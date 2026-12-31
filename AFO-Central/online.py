"""AFO Central provider engine. Only provider-issued media handles are accepted."""
from collections import OrderedDict, Counter
from concurrent.futures import Future, ThreadPoolExecutor
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler, ProxyHandler
import hashlib, json, mimetypes, re, threading, time, secrets, os, html, unicodedata
from pathlib import Path
from blocks import Disk
import source_discovery as extra440
from performance import Performance
from http.client import IncompleteRead
PROVIDERS={'cinema':'Cinemeta · movies and TV','maze':'TVMaze · TV and anime classification','art':'MetaHub · artwork','dex':'MangaDex · books and pages','open':'Openverse · public domain and CC0','archive':'Internet Archive · video and scanned books','peer':'PeerTube · independent video','itunes':'Apple · song catalog (metadata only)'}
PEERS={'peer':'sepiasearch.org','blender':'video.blender.org','peerTV':'peertube.tv','miolo':'videos.miolo.org','liberta':'video.liberta.vip','frama':'framatube.org','tilvids':'tilvids.com','uno':'peertube.uno','cemea':'videos.cemea.org','tedomum':'video.tedomum.net','spectra':'spectra.video','domaine':'videos.domainepublic.net','ploud':'video.ploud.fr','tchncs':'tube.tchncs.de','belgium':'peertube.be','infosec':'video.infosec.exchange','hardlimit':'video.hardlimit.com','kockatoo':'tube.kockatoo.org'}
DOMAINS={'itunes':['itunes.apple.com'],'cinema':['v3-cinemeta.strem.io'],'art':['images.metahub.space'],'maze':['api.tvmaze.com'],'dex':['mangadex.org','mangadex.network'],'open':['api.openverse.org','upload.wikimedia.org','archive.org','musopen.org','freesound.org','jamendo.com','metmuseum.org','europeana.eu','rawpixel.com'],'archive':['archive.org'],'peer':list(PEERS.values())}
META='https://v3-cinemeta.strem.io/'
DEX='https://api.mangadex.org/'
# Only these published collections can be requested directly from a recommendation.
ALBUMS=frozenset((
    'loyalty-freak-music-lofi-ambient-songs',
    'OpenGoldbergVariations',
    'Komiku-Poupis_incredible_adventures',
    'LoyaltyFreakMusic-ROLLERDISCODANCEDANCE',
    'musopen-chopin',
    'Komiku-TaleOnTheLate',
    'LoyaltyFreakMusicMELODIESWITHABEAT2018030251947223',
    'bach-well-tempered-clavier-book-1',
    'komiku-animal-summer-music-camp',
    'loyalty-freak-music-chill-for-real',
    'pandacd-715-js-bach-the-art-of-the-fugue-kunst-der-fuge-bwv-1080',
    'Komiku-ItsTimeForAdventureVol2',
))
BLOCK=256*1024
MIB=1024*1024
def check_url(group,url):
    u=urlsplit(url)
    if u.scheme!='https' or not u.hostname or u.username is not None or u.password is not None or u.port not in (None,443) or '\\' in url or len(url)>3000:raise ValueError()
    if group=="peer" and extra440.valid(u.hostname,url):return url
    if not any(u.hostname==d or u.hostname.endswith('.'+d) for d in DOMAINS[group]):raise ValueError()
    return url
class Redirect(HTTPRedirectHandler):
    def __init__(self,group):self.group=group
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        if urlsplit(req.full_url).hostname in extra440.HOSTS or urlsplit(newurl).hostname in extra440.HOSTS:raise ValueError()
        check_url(self.group,newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)
def fetch(group,url,headers=None):
    req=Request(check_url(group,url),headers={'User-Agent':'AllForOneCentral/3.2.0','Accept-Encoding':'identity',**(headers or {})})
    return build_opener(ProxyHandler({}),Redirect(group)).open(req,timeout=6)
def readlimit(resp,n):
    data=resp.read(n+1)
    if len(data)>n:raise ValueError()
    return data
def getjson(group,url,traffic=None):
    for attempt in range(2):
        try:
            with fetch(group,url,{'Accept':'application/json'}) as r:
                raw=readlimit(r,6*MIB)
                if traffic:traffic.count(received=len(raw))
                return json.loads(raw)
        except HTTPError as e:
            if attempt or e.code not in (502,503,504) or e.headers.get('Retry-After'):raise
        except (URLError,TimeoutError,ConnectionError):
            if attempt:raise
        time.sleep(.25)
class PreloadRangeRefused(ValueError):
    pass

class Engine:
    def __init__(self,folder,storage=None):
        self.performance=Performance()
        self.disk=Disk(storage or folder/"Cache",1024,folder)
        from traffic import Traffic
        self.traffic=Traffic(self.disk)
        self.failures={};self.limited={}
        self.config=folder/'providers.json'
        self.lock=threading.RLock()
        self.cache=OrderedDict();self.files=OrderedDict();self.pending={}
        self.epoch=0;self.used=0;self.stats=Counter()
        self.targets=OrderedDict()
        self.ahead=ThreadPoolExecutor(max_workers=4,thread_name_prefix='media')
        self.prefetch=set()
        self.catalog_times=[]
        self.channel_times=[]
        self.playlist_retry=0
        self.search_pool=ThreadPoolExecutor(max_workers=2,thread_name_prefix='catalog')
        self.active={k:True for k in PROVIDERS}
        self.budget=64
        if self.config.exists():
            cfg=json.loads(self.config.read_text())
            if storage is None:self.disk.configure(cfg.get('disk',1024))
            self.active={k:bool(cfg['enabled'].get(k,k=='itunes')) for k in PROVIDERS}
            self.budget=cfg['limit'] if cfg['limit'] in (16,32,64,128) else 64
    def status(self):
        with self.lock:
            return dict(disk=self.disk.status(),providers=PROVIDERS,enabled=dict(self.active),limit=self.budget,used=self.used,entries=len(self.cache),stats=dict(self.stats))
    def update(self,d):
        with self.lock:
            if not d.get('clear'):
                enabled=d['enabled'];limit=int(d['limit'])
                if set(enabled)!=set(PROVIDERS) or any(type(x)!=bool for x in enabled.values()) or limit not in (16,32,64,128):raise ValueError()
                choice=d.get('disk',self.disk.limit)
                disk=int(choice['limit'] if isinstance(choice,dict) else choice)
                if not 0<=disk<=51200:raise ValueError()
                tmp=self.config.with_suffix('.new')
                tmp.write_text(json.dumps(dict(enabled=enabled,limit=limit,disk=disk)))
                os.replace(tmp,self.config)
                self.active=enabled;self.budget=limit
            with self.traffic.lock:
                wipe=bool(d.get('clear')) or not disk
                self.disk.configure(self.disk.limit if d.get('clear') else disk,True,keep_usage=not wipe)
                if wipe:self.traffic.reset()
            self.failures.clear()
            self.cache.clear();self.files.clear();self.targets.clear();self.used=0;self.epoch+=1;self.stats.clear()
            return self.status()
    def memo(self,g,key,ttl,loader):
        with self.lock:
            if not self.active[g]:raise PermissionError()
            k=(self.epoch,g,key)
            value=self.cache.get(k)
            if value and value[0]>time.monotonic():
                self.stats['hits']+=1;self.cache.move_to_end(k);return value[1]
            if value:self.used-=self.cache.pop(k)[2]
            future=self.pending.get(k)
            leader=future is None
            if leader:
                future=self.pending[k]=Future();self.stats['misses']+=1
        if not leader:return future.result(timeout=14)
        try:
            data=loader()
            size=len(data[0]) if isinstance(data,tuple) else len(json.dumps(data).encode())
            with self.lock:
                if k[0]!=self.epoch:raise PermissionError()
                if size<=self.budget*MIB:
                    self.cache[k]=(time.monotonic()+ttl,data,size);self.used+=size
                    while self.used>self.budget*MIB or len(self.cache)>2048:
                        self.used-=self.cache.popitem(last=False)[1][2]
                future.set_result(data)
            return data
        except Exception as e:
            with self.lock:
                if not isinstance(e,PreloadRangeRefused):self.stats['errors']+=1
                self.pending.pop(k,None)
            future.set_exception(e)
            raise
        finally:
            with self.lock:
                if self.pending.get(k) is future:self.pending.pop(k,None)
    def issue(self,g,url,kind):
        check_url(g,url)
        ident=hashlib.sha256((g+'|'+url).encode()).hexdigest()[:32]
        with self.lock:
            if not self.active[g]:raise PermissionError()
            self.files[ident]=(g,url,kind,time.monotonic()+3600)
            self.files.move_to_end(ident)
            while len(self.files)>16000:self.files.popitem(last=False)
        return '/central/'+ident
    def part(self,g,url,family,n,speculative=False):
        epoch=self.epoch
        stride=MIB if family=='audio' else BLOCK
        key=self.disk.key(g,url,family+'-1m' if family=='audio' else 'video-256k' if family=='video' else family,n)
        account=getattr(self.disk.account,'profile','guest')
        host=urlsplit(url).hostname
        def retrieve():
            cached=self.disk.get(key)
            if cached:return cached
            if self.limited.get(host,0)>time.monotonic():
                self.stats['cooldown']+=1
                raise TimeoutError()
            for attempt in range(2):
                try:
                    result=load()
                    with self.lock:
                        if epoch!=self.epoch:raise PermissionError()
                        if self.performance.level()<2:self.disk.put(key,result)
                    return result
                except HTTPError as exc:
                    if exc.code==429 or exc.headers.get('Retry-After'):
                        from email.utils import parsedate_to_datetime
                        value=exc.headers.get('Retry-After','60')
                        try:delay=int(value)
                        except ValueError:
                            try:delay=parsedate_to_datetime(value).timestamp()-time.time()
                            except Exception:delay=60
                        with self.lock:self.limited[host]=time.monotonic()+max(1,delay)
                        raise
                    if attempt or exc.code not in (408,502,503,504) or exc.headers.get('Retry-After'):raise
                except (TimeoutError,URLError,ConnectionError,IncompleteRead):
                    if attempt:raise
                with self.lock:
                    self.targets.pop(url,None)
                    self.stats['retries']+=1
                time.sleep(.12)
        def load():
            start=n*stride
            headers={} if family=='image' else {'Range':f'bytes={start}-{start+stride-1}'}
            # Reuse a validated final CDN URL for adjacent byte ranges.
            with self.lock:
                target,expires=self.targets.get(url,(url,0))
            if expires<=time.monotonic():target=url
            try:response=fetch(g,target,headers)
            except (HTTPError,URLError,TimeoutError,ConnectionError) as err:
                if target==url or isinstance(err,HTTPError) and (err.code==429 or err.headers.get('Retry-After')):raise
                response=fetch(g,url,headers)
            with response as r:
                if r.url!=url and family!='image':
                    with self.lock:
                        self.targets[url]=(check_url(g,r.url),time.monotonic()+120)
                        while len(self.targets)>100:self.targets.popitem(last=False)
                mime=r.headers.get_content_type().lower()
                if mime in ('application/ogg','application/octet-stream'):
                    mime=mimetypes.guess_type(urlsplit(url).path)[0] or ''
                    if family=='audio' and mime in ('application/ogg','audio/ogg'):mime='audio/ogg'
                if not mime.startswith(family+'/') or mime not in ('audio/ogg','audio/mpeg','audio/mp4','audio/flac','audio/wav','audio/x-wav','video/mp4','video/webm','image/jpeg','image/webp','image/png','image/gif','image/avif'):raise ValueError()
                if r.status==206:
                    m=re.fullmatch(r'bytes (\d+)-(\d+)/(\d+)',r.headers.get('Content-Range',''))
                    if not m:raise ValueError()
                    lo,hi,total=map(int,m.groups())
                    if lo!=start or hi!=min(total-1,start+stride-1):raise ValueError()
                    data=readlimit(r,stride)
                    if len(data)!=hi-lo+1:raise ValueError()
                elif n==0 and r.status==200:
                    if speculative:raise PreloadRangeRefused()
                    data=readlimit(r,10*MIB);total=len(data)
                else:raise ValueError()
                if not total:raise ValueError()
                with self.lock:
                    if epoch==self.epoch:
                        self.stats['bytes']+=len(data)
                        self.traffic.count(received=len(data))
                return (data,total,mime,r.headers.get('ETag') or r.headers.get('Last-Modified'))
        key_bytes=('bytes',account,family,url,n)
        try:return self.memo(g,key_bytes,1800,retrieve)
        except PreloadRangeRefused:
            # A real Play request may have joined the speculative request.
            if speculative or epoch!=self.epoch:raise
            return self.memo(g,key_bytes,1800,retrieve)
    def schedule(self,g,url,family,n,epoch):
        profile=getattr(self.disk.account,'profile','guest')
        key=(epoch,g,('bytes',profile,family,url,n))
        def run():
            self.disk.account.profile=profile
            try:
                if self.epoch==epoch and self.performance.ahead():self.part(g,url,family,n)
            finally:
                with self.lock:self.prefetch.discard(key)
        with self.lock:
            if epoch!=self.epoch or len(self.prefetch)>=2*self.performance.ahead() or key in self.prefetch or key in self.pending or key in self.cache:return
            self.prefetch.add(key)
            self.ahead.submit(run)
    def serve(self,h,ident):
        with self.lock:
            entry=self.files.get(ident)
            if not entry or entry[3]<time.monotonic() or not self.active[entry[0]]:return h.reply(404)
            g,url,family,_=entry
            epoch=self.epoch
        try:first,size,mime,etag=self.part(g,url,family,0)
        except Exception:return h.reply(502)
        bounds=h.headers.get('Range')
        start,end=0,size-1
        if bounds is not None:
            m=re.fullmatch(r'bytes=(\d{0,18})-(\d{0,18})',bounds)
            if m and any(m.groups()):
                x,y=m.groups()
                start=int(x) if x else max(0,size-int(y))
                if x and y:end=min(int(y),end)
            else:start=size
            if start>end:
                h.headers_for(416,0,mime);h.send_header('Content-Range',f'bytes */{size}');h.end_headers();return
        if family=='video' and end-start+1>=262144 and h.command!='HEAD' and hasattr(h,'video_window'):
            h.video_window()
        h.headers_for(206 if bounds else 200,end-start+1,mime)
        if bounds:h.send_header('Content-Range',f'bytes {start}-{end}/{size}')
        h.send_header('Accept-Ranges','bytes');h.end_headers()
        if h.command=='HEAD':return
        stride=MIB if family=='audio' else BLOCK
        scheduled=held=-1
        try:
            while start<=end and epoch==self.epoch and h.connected():
                # Warm at most two adjacent video blocks, strictly inside the requested range.
                n=start//stride
                if scheduled!=n and len(first)<size and (n+1)*stride<=end:
                    scheduled=n
                    lead=min(self.performance.ahead(),1 if family=="audio" else 2)
                    for i in range(n+1,n+1+lead):
                        if i*stride<=end:self.schedule(g,url,family,i,epoch)
                if start<len(first):data,at=first,start
                else:
                    at=start%stride
                    if held!=n:
                        data,total,ctype,stamp=self.part(g,url,family,n)
                        if total!=size or ctype!=mime or stamp!=etag:raise ValueError()
                        held=n
                chunk=memoryview(data)[at:at+min(end-start+1,131072)]
                if not chunk:raise ValueError()
                h.wfile.write(chunk);self.traffic.count(sent=len(chunk),player=getattr(h,'player',None));start+=len(chunk)
            if start<=end:h.close_connection=True
        except Exception:h.close_connection=True
    @staticmethod
    def youtube_mode():
        if not os.environ.get('AFO_YOUTUBE_API_KEY','').strip():return 'off'
        channel=os.environ.get('AFO_YOUTUBE_CHANNEL_ID','').strip()
        playlist=os.environ.get('AFO_YOUTUBE_PLAYLIST_ID','').strip()
        if channel and not re.fullmatch('UC[A-Za-z0-9_-]{22}',channel):return 'invalid'
        if playlist and not re.fullmatch('PL[A-Za-z0-9_-]{10,78}',playlist):return 'invalid'
        return 'playlist' if playlist else 'channel' if channel else 'public'
    def youtube_metadata(self,resource,params,timeout=5):
        # Only these fixed Google API endpoints receive the host key, never a redirect.
        if resource not in ('search','playlistItems'):raise ValueError()
        key=os.environ.get('AFO_YOUTUBE_API_KEY','').strip()
        if not key:raise PermissionError()
        req=Request('https://www.googleapis.com/youtube/v3/'+resource+'?'+urlencode(params),
                    headers={'x-goog-api-key':key,'Accept':'application/json'})
        class NoRedirect(HTTPRedirectHandler):
            def redirect_request(self,*args):return None
        try:
            with build_opener(ProxyHandler({}),NoRedirect()).open(req,timeout=timeout) as res:
                payload=readlimit(res,128*1024)
                self.traffic.count(received=len(payload))
            data=json.loads(payload)
            if not isinstance(data,dict) or not isinstance(data.get('items'),list):raise ValueError()
            return data
        except (HTTPError,URLError,TimeoutError,ValueError,OSError,IncompleteRead):
            raise ConnectionError('YouTube metadata unavailable') from None
    def playlist_songs(self,playlist,channel,term,artist):
        # Read a bounded, owner-selected collection once across all paired clients.
        # Never serialize the playlist ID, pagination token or full index to a viewer.
        def load():
            with self.lock:
                if time.monotonic()<self.playlist_retry:raise ConnectionError('Playlist busy')
                self.playlist_retry=time.monotonic()+30
            params=dict(part='snippet,status',playlistId=playlist,maxResults=50,
                        fields='nextPageToken,items(status/privacyStatus,snippet(title,videoOwnerChannelId,videoOwnerChannelTitle,resourceId/videoId))')
            rows={}
            deadline=time.monotonic()+9
            for page in range(10):
                wait=deadline-time.monotonic()
                if wait<=0:raise TimeoutError()
                data=self.youtube_metadata('playlistItems',params,min(5,wait))
                for item in data['items'][:50]:
                    if item.get('status',{}).get('privacyStatus') not in ('public','unlisted'):continue
                    info=item.get('snippet',{})
                    video=info.get('resourceId',{}).get('videoId','')
                    owner=info.get('videoOwnerChannelId','')
                    if not re.fullmatch('[A-Za-z0-9_-]{11}',video) or not owner or (channel and channel!=owner):continue
                    title=info.get('title','').strip()
                    artist=info.get('videoOwnerChannelTitle','').strip()
                    if title and artist:rows[video]=dict(id=video,title=title[:200],artist=artist[:120])
                token=data.get('nextPageToken')
                if not token:break
                if not isinstance(token,str) or len(token)>512:raise ValueError()
                params['pageToken']=token
            with self.lock:self.playlist_retry=0
            return dict(tracks=list(rows.values()),truncated=bool(token))
        index=self.memo('itunes',('homePlaylist',playlist,channel),600,load)
        def compact(s):
            return ''.join(c for c in unicodedata.normalize('NFKD',s.casefold()) if c.isalnum())
        name=compact(term)
        if not name:raise ValueError()
        # Client also checks exact song and artist before opening the visible player.
        artists=[compact(a) for a in re.split(r'\s+(?:feat\.?|featuring|&|x|and)\s+|,\s*',artist,flags=re.I)]
        matches=[x for x in index['tracks'] if name in compact(x['title']) and
                 any(a and a in compact(x['artist']+' '+x['title']) for a in artists)]
        return dict(rows=matches[:50],playlist=True,truncated=index['truncated'] or len(matches)>50)
    def channel_songs(self,term,artist):
        mode=self.youtube_mode()
        channel=os.environ.get('AFO_YOUTUBE_CHANNEL_ID','').strip()
        if mode=='off':return dict(rows=[],off=True,reason='key')
        if mode=='invalid':return dict(rows=[],off=True,reason='channel')
        if not isinstance(artist,str) or not 1<=len(artist.strip())<=120:raise ValueError()
        artist=' '.join(artist.split())
        if mode=='playlist':
            return self.playlist_songs(os.environ['AFO_YOUTUBE_PLAYLIST_ID'].strip(),channel,term,artist)
        def load():
            with self.lock:
                now=time.monotonic()
                self.channel_times=[v for v in self.channel_times if now-v<86400]
                if len(self.channel_times)>=90 or sum(now-v<60 for v in self.channel_times)>=8:return dict(rows=[],busy=True)
                self.channel_times.append(now)
            params=dict(part='snippet',type='video',q=term+' '+artist,
                        videoEmbeddable='true',videoSyndicated='true',maxResults=8,
                        fields='items(id(videoId),snippet(title,channelId,channelTitle,liveBroadcastContent))')
            if channel:params['channelId']=channel
            items=self.youtube_metadata('search',params)['items']
            result=[]
            for item in items[:8]:
                video=item.get('id',{}).get('videoId','')
                details=item.get('snippet',{})
                if not re.fullmatch('[A-Za-z0-9_-]{11}',video):continue
                owner=details.get('channelId','')
                if not re.fullmatch('UC[A-Za-z0-9_-]{22}',owner) or (channel and owner!=channel):continue
                if details.get('liveBroadcastContent','none')!='none':continue
                result.append(dict(id=video,title=html.unescape(details.get('title',''))[:200],
                                   artist=html.unescape(details.get('channelTitle',''))[:120]))
            # Older clients treat rows as pre-approved videos. Keep public results separate.
            if not channel:return dict(rows=[],publicMatches=result)
            return dict(rows=result)
        return self.memo('itunes',('channelSearch',channel,term.casefold(),artist.casefold()),600,load)
    def query(self,d):
        op=d['action'];kind=d.get('kind','All')
        if kind not in ('All','Movie','Series','Music','Manga','Anime'):raise ValueError()
        term=' '.join(d.get('term','').split())
        if not 1<=len(term)<=100:raise ValueError()
        key=d.get('provider','')
        offset=int(d.get('offset',0))
        if key=='channelSongs':
            if op!='auto' or kind!='Music' or offset:raise ValueError()
            if not self.active['itunes']:return dict(rows=[],off=True)
            return self.channel_songs(term,d.get('artist'))
        if key=='itunes' and (op!='auto' or kind!='Music' or len(term)<2 or offset):raise ValueError()
        if op=='auto' and key=='discovered':
            if kind!='All' or not hasattr(self,'discovery'):return dict(rows=[])
            return self.discovery.browse(self,term)
        if op=='episodes' and key=='archive' and kind in ('All','Anime'):
            shows=self.query(dict(action='nexus',provider='archive',term=term,kind='Series'))
            if shows.get('off') or not shows['rows']:return shows
            try:
                meta=self.query(dict(action='titles',term=term,kind='Series'))
                names=[x['title'].casefold().strip() for x in meta['rows'] if x.get('kind')=='Anime']
            except Exception:names=[]
            result=[]
            for row in shows['rows']:
                title=row['title'].casefold()
                if any(name and re.match(re.escape(name)+r'(?:\W|$)',title) for name in names):
                    result.append(dict(row,kind='Anime'))
                elif kind=='All':result.append(row)
            return dict(rows=result)
        if op=='auto' and key=='album':
            if kind!='Music' or term not in ALBUMS:raise ValueError()
            if not self.active['archive']:return dict(rows=[],off=True)
            return self.memo('archive',('album',term),600,lambda:dict(rows=self.recordings('',album=term)))
        # A manual Music choice must never fall through to a different provider.
        if op=='auto' and key=='audio' and kind=='Music' and d.get('audioSource'):
            choice=d['audioSource']
            if choice=='open':
                return self.query(dict(d,action='primaryAudio'))
            if choice!='archive':raise ValueError()
            if not self.active['archive']:return dict(rows=[],off=True)
            return dict(rows=self.memo('archive',('recordings',term),600,lambda:self.recordings(term)))
        if op=='auto' and key=='audio' and self.active['archive']:
            def alternate():
                return self.memo('archive',('recordings',term),600,lambda:self.recordings(term))
            parallel=kind=='Music' or 'bach' in term.casefold() or 'ishizaka' in term.casefold()
            future=self.search_pool.submit(alternate) if parallel else None
            try:base=self.query(dict(d,action='primaryAudio'))['rows'] if self.active['open'] else []
            except (TimeoutError,URLError,ConnectionError,IncompleteRead,ValueError,KeyError):base=[]
            alt=[]
            if not base or future or kind=='Music':
                try:alt=future.result(timeout=2 if base else 7) if future else alternate()
                except Exception:pass
            if alt and not base:self.stats['failovers']+=1
            return dict(rows=alt+base)
        if op=='peerFile':
            if key not in PEERS or not re.fullmatch('[A-Za-z0-9-]{10,64}',term):raise ValueError()
            def resolve():
                data=self.metadata('peer','https://'+PEERS[key]+'/api/v1/videos/'+term)
                if data.get('nsfw') or data.get('privacy',{}).get('id')!=1:raise ValueError()
                links=[]
                for f in data.get('files',[]):
                    try:
                        url=check_url('peer',f['fileUrl'])
                        if not urlsplit(url).path.lower().endswith(('.mp4','.webm')):continue
                        links.append((abs(int(f['resolution']['id'])-720),url))
                    except (KeyError,ValueError,TypeError):continue
                return dict(files=[self.issue('peer',url,'video') for _,url in sorted(links)[:3]])
            return self.memo('peer',('peerFile',key,term),600,resolve)
        if op=='art':
            if not re.fullmatch('tt[0-9]{6,12}',term):raise ValueError()
            part='poster/small' if key=='poster' else 'background/medium'
            return dict(src=self.issue('art',f'https://images.metahub.space/{part}/{term}/img','image'))
        if op=='titles':
            if kind=='Series':key='maze'
            elif kind in ('Movie','Anime'):key='films' if kind=='Movie' else 'shows'
            else:return dict(rows=[])
        elif op=='nexus':key='archive'
        elif op!='auto' and not (op=='primaryAudio' and key=='audio'):raise ValueError()
        g=('peer' if key in PEERS else 'cinema' if key in ('films','shows','tmdb') else 'dex' if key in ('dex','dexPages','dexFeed') else 'open' if key in ('audio','prints') else key)
        if g not in self.active or not self.active[g]:
            if op=='titles' and kind in ('Series','Anime') and self.active['cinema' if g=='maze' else 'maze']:
                return self.alternate(g,kind,term)
            return dict(rows=[],off=True)
        if not 0<=offset<=9900:raise ValueError()
        cachekey=(key,term.casefold() if key=='itunes' else term,offset,kind if key in ('tmdb','archive') else '')
        def lookup():
            with self.lock:
                count,until=self.failures.get(key,(0,0))
                if until>time.monotonic():
                    self.stats['cooldown']+=1
                    raise TimeoutError()
            try:result=self.lookup(g,key,kind,term,offset)
            except (TimeoutError,URLError,ConnectionError,IncompleteRead) as err:
                if isinstance(err,HTTPError) and err.code<500 and err.code!=429:raise
                with self.lock:
                    count=self.failures.get(key,(0,0))[0]+1
                    self.failures[key]=(count,time.monotonic()+min(60,5*count) if count>=2 else 0)
                raise
            with self.lock:self.failures.pop(key,None)
            return result
        try:result=self.memo(g,cachekey,90 if key=='dexPages' else 600,lookup)
        except (TimeoutError,URLError,ConnectionError,IncompleteRead):
            if op=='titles' and kind in ('Series','Anime'):return self.alternate(g,kind,term)
            raise
        if key=='itunes':return dict(result,youtubeMode=self.youtube_mode())
        if op=='titles' and g=='cinema':
            return dict(rows=[dict(title=x['title'],year=str(x['year'])[:4],provider='Cinemeta',kind='Series' if x['tv'] else 'Movie',url='',about='') for x in result['rows']])
        return result
    def alternate(self,g,kind,term):
        key='shows' if g=='maze' else 'maze'
        with self.lock:self.stats['failovers']+=1
        data=self.query(dict(action='auto',kind=kind,term=term,provider=key))
        if key=='maze':return dict(rows=[x for x in data['rows'] if x['kind']==kind])
        return dict(rows=[dict(title=x['title'],year=str(x['year'])[:4],provider='Cinemeta',kind=kind,imdb=x['id'],url='',about='') for x in data['rows']])
    def metadata(self,group,url):
        return getjson(group,url,self.traffic)
    def lookup(self,g,key,kind,term,offset):
        q=quote(term,safe='')
        rows=[]
        if key=='itunes':
            # Explicit Music searches only. Neither preview URLs nor media handles
            # are part of the catalog response. Cached requests cost no quota.
            with self.lock:
                now=time.monotonic()
                self.catalog_times=[t for t in self.catalog_times if now-t<60]
                if len(self.catalog_times)>=18:raise ValueError('Catalog busy')
                self.catalog_times.append(now)
            url='https://itunes.apple.com/search?'+urlencode(dict(term=term,media='music',entity='song',country='IN',limit=100))
            with fetch('itunes',url,{'Accept':'application/json'}) as response:
                raw=readlimit(response,3000000)
                self.traffic.count(received=len(raw))
            for x in json.loads(raw).get('results',[])[:100]:
                if x.get('kind')!='song' or not x.get('trackName') or not x.get('artistName'):continue
                rows.append(dict(title=str(x['trackName'])[:220],artist=str(x['artistName'])[:200],
                    album=str(x.get('collectionName') or '')[:180],genre=str(x.get('primaryGenreName') or '')[:80],
                    year=str(x.get('releaseDate') or '')[:4],ms=int(x.get('trackTimeMillis') or 0)))
            return dict(rows=rows)
        if key in ('films','shows'):
            tv=key=='shows'
            for x in self.metadata(g,META+'catalog/'+('series' if tv else 'movie')+'/top/search='+q+'.json')['metas'][:24]:
                if re.fullmatch(r'tt\d{6,12}',x.get('id','')):
                    rows.append(dict(id=x['id'],tv=tv,title=x['name'],year=x.get('releaseInfo','')))
        elif key=='tmdb':
            if not re.fullmatch(r'tt\d{6,12}',term):raise ValueError()
            m=self.metadata(g,META+'meta/'+('movie' if kind=='Movie' else 'series')+'/'+term+'.json')['meta']
            if m['id']!=term:raise ValueError()
            today=time.strftime('%Y-%m-%d')
            return dict(tmdb=int(m['moviedb_id']),episodes=[[v['season'],v['episode']] for v in m.get('videos',[]) if (v.get('season') or 0)>0 and (v.get('episode') or 0)>0 and (v.get('released') or '')[:10]<=today][:3500])
        elif key=='maze':
            for hit in self.metadata(g,'https://api.tvmaze.com/search/shows?q='+q)[:18]:
                x=hit['show'];anime=x.get('type')=='Animation' and x.get('language')=='Japanese'
                rows.append(dict(title=x['name'],year=(x.get('premiered') or '')[:4],imdb=(x.get('externals') or {}).get('imdb'),kind='Anime' if anime else 'Series',provider='TVMaze',channel=(x.get('webChannel') or {}).get('name',''),about=re.sub('<[^>]+>','',x.get('summary') or '')[:500],url=''))
        elif key=='dex':
            data=self.metadata(g,DEX+'manga?limit=8&contentRating%5B%5D=safe&contentRating%5B%5D=suggestive&title='+q)
            for x in data['data']:
                titles=x['attributes']['title']
                rows.append(dict(id=x['id'],title=titles.get('en') or titles.get('ja-ro') or next(iter(titles.values()))))
        elif key in ('dexFeed','dexPages'):
            if not re.fullmatch('[a-f0-9-]{36}',term):raise ValueError()
            if key=='dexFeed':
                data=self.metadata(g,DEX+'manga/'+term+'/feed?translatedLanguage%5B%5D=en&order%5Bchapter%5D=asc&limit=100&offset='+str(offset))
                for x in data['data']:
                    a=x['attributes']
                    if not a.get('externalUrl') and 0<(a.get('pages') or 0)<=200:rows.append(dict(id=x['id'],chapter=a.get('chapter',''),pages=a['pages']))
                return dict(rows=rows,more=offset+100<min(10000,data['total']))
            data=self.metadata(g,DEX+'at-home/server/'+term+'?forcePort443=true')
            c=data['chapter']
            if not re.fullmatch('[a-f0-9]+',c['hash']) or not 1<=len(c['dataSaver'])<=200:raise ValueError()
            return dict(pics=[dict(src=self.issue(g,data['baseUrl']+'/data-saver/'+c['hash']+'/'+quote(file,safe=''),'image')) for file in c['dataSaver']])
        elif g=='open':
            audio=key=='audio'
            url='https://api.openverse.org/v1/'+('audio' if audio else 'images')+'/?license=pdm,cc0&page_size=12&q='+q
            for x in self.metadata(g,url)['results']:
                if x.get('license') not in ('cc0','pdm'):continue
                try:
                    src=self.issue(g,x['url'],'audio' if audio else 'image')
                    rows.append(dict(title=x['title'],src=src,creator=x.get('creator'),license=x['license'],
                                     album=x.get('album'),genre=x.get('genre'),language=x.get('language'),
                                     tags=[t.get('name','') for t in (x.get('tags') or [])[:10] if isinstance(t,dict)]))
                except (KeyError,ValueError,TypeError):continue
        elif g=='peer':
            data=self.metadata(g,'https://'+PEERS[key]+'/api/v1/search/videos?count=12&nsfw=false&search='+q)
            for x in data['data'][:12]:
                if x.get('nsfw'):continue
                rows.append(dict(name=x.get('name'),duration=x.get('duration'),embedPath=x.get('embedPath'),account=dict(host=(x.get('account') or {}).get('host'))))
        elif g=='archive':return self.archive(kind,term)
        return dict(rows=rows)
    def recordings(self,term,album=None):
        words=' '.join(re.findall(r'\w+',term))
        if album is not None:
            if album not in ALBUMS:raise ValueError()
            ids=[album]
        elif not words:return []
        elif 'bach' in words.casefold() or 'ishizaka' in words.casefold():
            ids=['bach-well-tempered-clavier-book-1']
        else:
            params={'q':f'(title:({words}) OR creator:({words}) OR subject:({words}) OR language:({words})) AND mediatype:audio AND licenseurl:*publicdomain*','fl[]':'identifier,licenseurl','rows':24,'output':'json'}
            docs=self.metadata('archive','https://archive.org/advancedsearch.php?'+urlencode(params))['response']['docs']
            ids=[d['identifier'] for d in docs if '/publicdomain/' in str(d.get('licenseurl',''))][:3]
        out=[]
        for ident in ids:
            if not re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,149}',ident):continue
            data=self.metadata('archive','https://archive.org/metadata/'+ident)
            meta=data['metadata']
            license=re.fullmatch(r'https?://creativecommons\.org/publicdomain/(mark|zero)/1\.0/?',str(meta.get('licenseurl','')))
            if not license or data.get('is_dark') or meta.get('access-restricted-item'):continue
            for f in data['files']:
                name=f.get('name','')
                if f.get('private') or not re.fullmatch(r'[^/\\]{1,225}\.mp3',name,re.I):continue
                title=str(f.get('title') or name[:-4])
                artist=str(f.get('artist') or meta.get('creator') or '')[:160]
                link=self.issue('archive','https://archive.org/download/'+ident+'/'+quote(name,safe=''),'audio')
                out.append(dict(title=title[:180],creator=artist,artist=artist,album=str(meta.get('title',''))[:160],genre=str(f.get('genre') or meta.get('subject') or '')[:120],language=str(meta.get('language',''))[:50],provider='Internet Archive',license='cc0' if license[1]=='zero' else 'pdm',src=link))
                if len(out)>=(150 if album else 12):return out
        return out
    def archive(self,kind,term):
        rows=[]
        if kind not in ('Movie','Anime','Series','Manga'):return dict(rows=[])
        def add(title,ident,file='',pages=0):
            if not re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,149}',ident):return
            base='https://archive.org/download/'+ident+'/'
            row=dict(kind=kind,title=title,provider='Internet Archive · Central',source='https://archive.org/details/'+ident,external=True,resolved=True)
            if pages:
                pics=[dict(src=self.issue('archive',base+'page/n'+str(n)+'_w900.jpg','image')) for n in range(min(200,pages))]
                row.update(type='image',pics=pics,src=pics[0]['src'],pages=len(pics),key='central-'+ident)
            elif file and re.fullmatch(r'[^/\\]{1,230}\.(mp4|webm)',file,re.I):
                row.update(type='video',src=self.issue('archive',base+quote(file,safe=''),'video'))
            else:return
            rows.append(row)
        name=term.casefold()
        if kind=='Movie' and 'big buck bunny' in name:add('Big Buck Bunny','satplus-big-buck-bunny','big_buck_bunny_1080p_h264.mp4')
        if kind=='Anime' and 'morevna' in name:add('Morevna Episode 3','morevna-ep3','morevna-3.0.2-en.mp4')
        if kind=='Manga' and 'hokusai' in name:add('Hokusai manga','hokusaimangav4katsa',pages=31)
        if rows:return dict(rows=rows)
        words=' '.join(re.findall(r'\w+',term))
        if not words:return dict(rows=[])
        typ='texts' if kind=='Manga' else 'movies'
        query=f'title:({words}) AND mediatype:{typ} AND (licenseurl:*creativecommons.org* OR collection:prelinger)'
        if kind=='Manga':query+=' AND title:manga'
        if kind=='Series':query+=' AND (subject:television OR title:episode)'
        if kind=='Anime':query+=' AND (subject:anime OR subject:animation)'
        url='https://archive.org/advancedsearch.php?'+urlencode({'q':query,'fl[]':'identifier,title,imagecount','rows':4,'output':'json'})
        for x in self.metadata('archive',url)['response']['docs'][:2]:
            ident=x['identifier']
            if not re.fullmatch('[a-zA-Z0-9_][a-zA-Z0-9_.-]{1,149}',ident):continue
            if kind=='Manga':add(str(x['title']),ident,pages=int(x.get('imagecount') or 0));continue
            try:
                data=self.metadata('archive','https://archive.org/metadata/'+ident)
                if data.get('is_dark') or data.get('metadata',{}).get('access-restricted-item'):continue
                for f in data['files']:
                    if f.get('private') or not f['name'].lower().endswith(('.mp4','.webm')):continue
                    add(str(x['title']),ident,f['name']);break
            except Exception:continue
        return dict(rows=rows)
