// AFO Central on Windows. One tray process belongs to one running host.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed class AdDomains {
    readonly HashSet<string> blocked=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    readonly HashSet<string> allowed=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
    internal AdDomains(string file) {
        var bytes=File.ReadAllBytes(file);
        int count=IPAddress.NetworkToHostOrder(BitConverter.ToInt32(bytes,0));
        if(bytes.Length-8!=IPAddress.NetworkToHostOrder(BitConverter.ToInt32(bytes,4)))throw new InvalidDataException();
        for(int start=8;start<bytes.Length;) {
            int end=Array.IndexOf<byte>(bytes,0,start+1);
            if(end<=start+1||(bytes[start]!=1&&bytes[start]!=2))throw new InvalidDataException();
            (bytes[start]==1?blocked:allowed).Add(Encoding.ASCII.GetString(bytes,start+1,end-start-1));
            start=end+1;
        }
        if(count!=blocked.Count+allowed.Count||!Blocks("ads.doubleclick.net"))throw new InvalidDataException();
    }
    internal bool Blocks(string host) {
        bool deny=false;
        for(string h=host.TrimEnd('.');;){
            int dot=h.IndexOf('.');
            if(dot<0)return deny;
            if(allowed.Contains(h))return false;
            if(blocked.Contains(h))deny=true;
            h=h.Substring(dot+1);
        }
    }
}

sealed class TrayContext : ApplicationContext {
    const string Local="http://127.0.0.1:8878";
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly AdDomains guard;
    readonly Process server;
    readonly System.Windows.Forms.Timer poll=new System.Windows.Forms.Timer();
    readonly NotifyIcon tray=new NotifyIcon();
    readonly Form[] windows=new Form[2];
    readonly EventWaitHandle[] signals=new EventWaitHandle[3];
    bool ending=false;
    int last=0;
    [DllImport("shell32.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]static extern int SetCurrentProcessExplicitAppUserModelID(string id);
    [DllImport("user32.dll")]static extern bool SetProcessDPIAware();

    internal TrayContext(int pid,string startup){
        server=Process.GetProcessById(pid);
        guard=new AdDomains(Path.Combine(root,"adguard.bin"));
        tray.Icon=new Icon(Path.Combine(root,"All-for-One.ico"),SystemInformation.SmallIconSize);
        tray.Text="All for One Central · Server online";
        var menu=new ContextMenuStrip();
        menu.Items.Add("Open All for One",null,(s,e)=>Open(0));
        menu.Items.Add("Server console",null,(s,e)=>Open(1));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Minimize to tray",null,(s,e)=>{foreach(var window in windows)if(window!=null)window.Hide();});
        tray.ContextMenuStrip=menu;
        tray.MouseClick+=(s,e)=>{if(e.Button==MouseButtons.Left)Open(last);};
        tray.Visible=true;
        for(int i=0;i<signals.Length;i++)
            signals[i]=new EventWaitHandle(false,EventResetMode.AutoReset,@"Local\AllForOne.8878."+i);
        poll.Interval=200;
        poll.Tick+=(s,e)=>{
            if(server.HasExited||signals[2].WaitOne(0)){ExitThread();return;}
            for(int i=0;i<2;i++)if(signals[i].WaitOne(0))Open(i);
        };
        poll.Start();
        if(startup!="background")Open(startup=="admin"?1:0);
    }
    protected override void ExitThreadCore(){
        ending=true;
        poll.Stop();
        foreach(var w in windows)if(w!=null)w.Dispose();
        tray.Visible=false;
        tray.Icon.Dispose();
        tray.Dispose();
        foreach(var signal in signals)signal.Dispose();
        server.Dispose();
        base.ExitThreadCore();
    }
    void Open(int id){
        if(ending)return;
        last=id;
        var w=windows[id];
        if(w==null||w.IsDisposed){
            w=windows[id]=new Form {
                Text=id==0?"All for One · Central":"All for One · Admin",
                Icon=new Icon(Path.Combine(root,"All-for-One.ico"),SystemInformation.IconSize),ShowIcon=true,StartPosition=FormStartPosition.CenterScreen,
                Size=new Size(1320,840),MinimumSize=new Size(480,340)
            };
            w.BackColor=Color.FromArgb(12,10,17);
            w.FormClosing+=(s,e)=>{
                if(!ending&&e.CloseReason==CloseReason.UserClosing){
                    e.Cancel=true;
                    last=id;
                    w.Hide();
                }
            };
            w.Activated+=(s,e)=>last=id;
            w.Shown+=(s,e)=>Load(w,id);
        }
        w.Show();
        if(w.WindowState==FormWindowState.Minimized)w.WindowState=FormWindowState.Normal;
        w.Activate();
    }
    static bool IsPage(Uri u){
        return u!=null&&u.GetLeftPart(UriPartial.Authority)==Local&&String.IsNullOrEmpty(u.UserInfo);
    }
    async void Load(Form w,int id){
        string url=Local+(id==1?"/admin":"/");
        try{
            var web=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=w.BackColor };
            w.Controls.Add(web);
            string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AFO-Explorer","WebView");
            var env=await CoreWebView2Environment.CreateAsync(null,profile);
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.PermissionRequested+=(s,e)=>e.State=CoreWebView2PermissionState.Deny;
            core.NewWindowRequested+=(s,e)=>{
                e.Handled=true;
                // A user-added site shortcut from the top-level local page only.
                Uri target,from;
                if(e.IsUserInitiated&&e.OriginalSourceFrameInfo!=null&&
                   Uri.TryCreate(e.OriginalSourceFrameInfo.Source,UriKind.Absolute,out from)&&IsPage(from)&&
                   Uri.TryCreate(e.Uri,UriKind.Absolute,out target)&&target.Scheme=="https"&&target.UserInfo.Length==0)
                    Process.Start(new ProcessStartInfo(target.AbsoluteUri){UseShellExecute=true});
            };
            core.DownloadStarting+=(s,e)=>{e.Cancel=e.DownloadOperation.Uri!=Local+"/browser-ca.crt";};
            core.NavigationStarting+=(s,e)=>{
                Uri to;
                if(!Uri.TryCreate(e.Uri,UriKind.Absolute,out to)||!IsPage(to)){e.Cancel=true;return;}
                int page=to.AbsolutePath=="/"?0:to.AbsolutePath=="/admin"?1:-1;
                if(page>=0&&page!=id){e.Cancel=true;Open(page);}
            };
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All,CoreWebView2WebResourceRequestSourceKinds.All);
            core.WebResourceRequested+=(s,e)=>{
                Uri u;
                if(Uri.TryCreate(e.Request.Uri,UriKind.Absolute,out u)&&(u.Scheme=="http"||u.Scheme=="https")&&!IsPage(u)&&guard.Blocks(u.IdnHost))
                    e.Response=env.CreateWebResourceResponse(null,403,"Blocked by AFO","Cache-Control: no-store");
            };
            if(id==0)await core.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(root,"player-controls.js")));
            FormWindowState previous=FormWindowState.Normal;
            Rectangle bounds=Rectangle.Empty;
            core.ContainsFullScreenElementChanged+=(s,e)=>{
                if(core.ContainsFullScreenElement){
                    previous=w.WindowState;bounds=w.Bounds;
                    var monitor=Screen.FromControl(w);
                    w.WindowState=FormWindowState.Normal;
                    w.FormBorderStyle=FormBorderStyle.None;
                    w.Bounds=monitor.Bounds;
                }else{
                    w.FormBorderStyle=FormBorderStyle.Sizable;
                    w.Bounds=bounds;w.WindowState=previous;
                }
            };
            core.Navigate(url);
        }catch(Exception ex){
            if(ending||w.IsDisposed)return;
            w.Controls.Clear();
            w.Controls.Add(new Label{Dock=DockStyle.Fill,ForeColor=Color.White,TextAlign=ContentAlignment.MiddleCenter,
                Text="AFO could not start the embedded player. Repair Microsoft Edge WebView2 and reopen AFO."+
                Environment.NewLine+url+Environment.NewLine+ex.GetType().Name});
        }
    }
    [STAThread]static void Main(string[] args){
        SetCurrentProcessExplicitAppUserModelID("AllForOne.Central.Desktop");
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if(args.Length!=2)return;
        try{Application.Run(new TrayContext(Int32.Parse(args[0]),args[1]));}
        catch(Exception){Environment.ExitCode=1;}
    }
}