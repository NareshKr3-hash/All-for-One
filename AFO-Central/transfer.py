"""Local-only transfer handoff for a configured PC download client."""
from pathlib import Path
from hashlib import sha256
import os, tempfile
ROOT=Path(__file__).resolve().parent
def stage(path,watch):
    path=Path(path)
    ext=path.suffix.lower()
    if ext not in ('.torrent','.nzb') or not path.is_file() or path.is_symlink():
        raise ValueError('Choose a local .torrent or .nzb file.')
    with path.open('rb') as src:data=src.read(16*1048576+1)
    if not data or len(data)>16*1048576:raise ValueError('Descriptor must be 1 byte to 16 MiB.')
    if ext=='.torrent':
        valid=data.startswith(b'd') and b'4:info' in data and data.endswith(b'e')
    else:valid=b'<nzb' in data[:4096].lower() and b'</nzb>' in data[-1024:].lower()
    if not valid:raise ValueError('Unrecognized descriptor format.')
    dest=Path(watch)
    if not dest.is_dir():raise ValueError('Configure the downloader watch folder first.')
    name=dest/('afo-'+sha256(data).hexdigest()[:24]+ext)
    if name.exists():raise ValueError('This item is already waiting.')
    with tempfile.NamedTemporaryFile(dir=dest,suffix='.part',delete=False) as f:
        tmp=Path(f.name)
        f.write(data)
    try:
        if name.exists():raise ValueError('This item is already waiting.')
        tmp.rename(name)
    finally:tmp.unlink(missing_ok=True)
    return name
def main():
    from tkinter import Tk,filedialog,messagebox
    window=Tk();window.withdraw()
    path=filedialog.askopenfilename(title='Choose an authorized transfer',filetypes=[('Transfer descriptors','*.torrent *.nzb')])
    if not path:return
    torrent=path.lower().endswith('.torrent')
    label='Torrent' if torrent else 'Usenet'
    folder=filedialog.askdirectory(title='Select your '+label+' client’s monitored input folder',mustexist=True)
    if not folder:return
    warning='Peers can see your public IP and the client may upload pieces.' if torrent else 'Your news provider will receive requests from the PC.'
    if not messagebox.askyesno('Queue on this PC?',Path(path).name+'\n\n'+warning+'\nThe client may start immediately. Use authorized media only.\n\nQueue in '+folder+'?',default='no'):return
    try:
        stage(path,folder)
        messagebox.showinfo('Queued','Descriptor copied. Check the download client for progress. Completed media in the appropriate Library folder appears on refresh.')
    except (ValueError,OSError) as err:messagebox.showerror('Could not queue',str(err))
if __name__=='__main__':main()

