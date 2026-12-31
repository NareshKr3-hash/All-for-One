"""Isolated offline regressions for AFO 4.4.0. No remote media or real profiles."""
import datetime, json, tempfile, sys, os, wave
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,'AFO-Central')
import source_discovery as sd
from cryptography.exceptions import InvalidSignature
from online import Engine, check_url, PEERS, PROVIDERS, Redirect
from urllib.request import Request

assert set(sd.catalog())==sd.HOSTS
assert Path("AFO-Central/sources440.json").read_bytes()==Path("android/assets/sources440.json").read_bytes()
assert not set(PEERS.values()).intersection(sd.HOSTS)
with tempfile.TemporaryDirectory() as temp:
    folder=Path(temp)
    os.environ['AFO_EXPLORER_STATE']=temp
    import central
    doc=json.loads(Path('AFO-Central/sources440.json').read_text())
    doc['catalog']='W10='
    p=folder/'bad.json'
    p.write_text(json.dumps(doc))
    try:sd.catalog(p);raise AssertionError('accepted changed catalog')
    except InvalidSignature:pass
    e=Engine(folder,folder/'Cache')
    disabled=next(k for k in e.active if k!='peer')
    e.active[disabled]=False
    before=list(e.active.items()),list(PEERS.items()),list(PROVIDERS.items())
    def create():return sd.Discovery(folder,lambda:e.active['peer'],lambda:True)
    d=e.discovery=create()
    d.command('schedule440',dict(day=7,hour=3,auto=True,enabled=True,initial=True))
    assert not d.running and not d.data['records'] and 'Waiting' in d.note
    assert datetime.datetime.fromtimestamp(sd.due(7,3,datetime.datetime(2026,1,5,5))/1000)==datetime.datetime(2026,1,11,3)
    def stub(host):
        return [dict(title='Sample '+host,url='https://'+host+'/static/web-videos/123-720.mp4')]
    q=dict(kind='All',term='*',provider='discovered',action='auto')
    with patch.object(sd,'probe',stub):
        d.scan(True);d.scan(True)
        assert len(e.query(q)['rows'])==1
        host='peertube.debian.social'
        d.command('ignore440',dict(id=host));d.scan(True)
        assert len(e.query(q)['rows'])==1
        d.command('restore440',dict(id=host));d.command('approve440',dict(id=host))
        assert len(e.query(q)['rows'])==2
        d.command('schedule440',dict(day=2,hour=18,auto=False,enabled=False))
    with patch.object(sd,'probe',side_effect=OSError):
        d.scan(True)
    d=e.discovery=create()
    assert not d.data['enabled'] and not d.running
    assert len(e.query(q)['rows'])==2 and all(x['added'] and not x['ok'] for x in d.snapshot()['items'])
    assert before==(list(e.active.items()),list(PEERS.items()),list(PROVIDERS.items()))
    e.active['peer']=False
    assert e.query(q)['off']
    for url in ('https://media.fsfe.org/private','https://media.fsfe.org/static/videos/../x.mp4',
                'https://media.fsfe.org.invalid/static/videos/1.mp4','http://media.fsfe.org/static/videos/x.mp4'):
        try:check_url('peer',url);raise AssertionError(url)
        except ValueError:pass
    try:
        Redirect('peer').redirect_request(Request(stub(host)[0]['url']),None,302,'',{},'https://peertube.tv/test')
        raise AssertionError('redirect accepted')
    except ValueError:pass
    e.disk.db.close()
    print('PASS signed catalog, schedule, idle deferral, deduplication, review, restart, failure, source order, disabled flags, URL checks')
    audio=folder/'example.wav'
    with wave.open(str(audio),'wb') as out:
        out.setparams((1,2,8000,800, 'NONE','not compressed'))
        out.writeframes(bytes(1600))
    def chunk(tag,x):return tag+len(x).to_bytes(4,'little')+x+(b'\0' if len(x)%2 else b'')
    data=audio.read_bytes()+chunk(b'LIST',b'INFO'+chunk(b'IART',b'House player\0')+chunk(b'INAM',b'Quiet\0')+chunk(b'IGNR',b'Jazz\0')+chunk(b'IPRD',b'Album 1\0'))
    audio.write_bytes(data[:4]+(len(data)-8).to_bytes(4,'little')+data[8:])
    tags=central.music_tags(str(audio),audio.stat().st_size,audio.stat().st_mtime_ns)
    assert tags['artist']=='House player' and tags['title']=='Quiet' and tags['genre']=='Jazz' and tags['album']=='Album 1',tags
    print('PASS local music metadata from tagged silent audio')

    from types import SimpleNamespace as NS
    from time import monotonic
    block=262144
    def header(seconds):
        return (b'\x00\x00\x00\x64mvhd'+bytes(12)+(1000).to_bytes(4,'big')+
            int(seconds*1000).to_bytes(4,'big')).ljust(block,b'\0')
    assert central.movie_prefix440(header(60),block*40)==block*4
    assert central.movie_prefix440(header(60),block*400)==block*16
    assert central.movie_prefix440(bytes(120),block*500)==block
    (folder/'warm').mkdir()
    eng=Engine(folder/'warm')
    eng.disk.shares={'one':block*2}
    ctl=NS(stopping=None,performance=NS(economy=False,level=lambda:0),scanner_busy=lambda:False)
    h=NS(server=NS(control=ctl,online=eng,library=NS(files={})),cache_account=lambda:'one')
    src='/central/'+'a'*32
    eng.files[src[9:]]=('archive','https://archive.org/download/test/item.mp4','video',monotonic()+20)
    def warm():return central.smart440(h,{'term':src})
    with patch.object(eng,'part',return_value=(header(60),40*block,'video/mp4','v1')) as load,patch.object(central,'wifi440',return_value=False) as net:
        assert not warm()['prepared']
        net.return_value=True
        ctl.scanner_busy=lambda:True
        assert not warm()['prepared']
        ctl.scanner_busy=lambda:False
        ctl.performance.economy=True
        assert not warm()['prepared']
        ctl.performance.economy=False
        h.tv_session={'paired':True,'end':monotonic()+100}
        assert not warm()['prepared'] and not load.called
        h.tv_session['online']={src:True}
        assert warm()['bytes']==block*2 and load.call_count==2
        assert eng.disk.account.profile=='guest'
        central._smart_lock.acquire()
        try:assert not warm()['prepared']
        finally:central._smart_lock.release()
        assert not central.smart440(h,{'term':'https://example.org/file.mp4'})['prepared']
    eng.disk.db.close()
    from unittest.mock import Mock
    from online import PreloadRangeRefused
    poster='f'*32
    eng.files[poster]=('art','https://images.metahub.space/poster/tt0109830/img','image',monotonic()+5)
    ctl.admit=Mock(return_value=False)
    h.path='/central/'+poster
    h.delivery_key=lambda:('','desktop')
    h.reply=lambda status:status
    with patch.object(eng,'serve',return_value=200) as serve:
        assert central.Handler.media(h)==200 and not ctl.admit.called
        h.path=src
        assert central.Handler.media(h)==429 and ctl.admit.called and serve.call_count==1
    with patch.object(eng,'memo',side_effect=[PreloadRangeRefused(),b'normal']) as memo:
        assert eng.part('archive','https://archive.org/download/test/item.mp4','video',0)==b'normal' and memo.call_count==2
    print('PASS Poster admission and foreground Play retry after declined preload')
    print('PASS Smart Preloading Wi-Fi, idle, economy, duration, profile budget, single host slot and access checks')

# Never import stream, artwork, preview URL or store payload from catalog search.
from io import BytesIO
with tempfile.TemporaryDirectory() as temp:
    eng=Engine(Path(temp))
    row=dict(kind='song',artistName='Artist',trackName='Title',collectionName='Album',primaryGenreName='Pop',
             trackTimeMillis=145000,releaseDate='2025-01-01',previewUrl='https://example.invalid/song',artworkUrl100='x')
    with patch('online.fetch',return_value=BytesIO(json.dumps({'results':[row]}).encode())) as req:
        query=dict(action='auto',provider='itunes',term='Artist',kind='Music')
        result=eng.query(query)
        assert result['rows']==[dict(title='Title',artist='Artist',genre='Pop',year='2025',ms=145000,album='Album')]
        assert eng.query(dict(query,term='artist'))==result and req.call_count==1 and not eng.files
        assert req.call_args.args[1].startswith('https://itunes.apple.com/search?')
        eng.active['itunes']=False
        assert eng.query(query)['off'] and req.call_count==1
    eng.disk.db.close()
print('PASS metadata-only artist index, disabled setting, cache and payload allowlist')

with tempfile.TemporaryDirectory() as temp:
    eng=Engine(Path(temp))
    query=dict(action='auto',provider='audio',kind='Music',term='silence')
    with patch.object(eng,'recordings',return_value=[{'title':'Archive'}]) as archive,patch.object(eng,'lookup',return_value={'rows':[{'title':'Openverse'}]}) as search:
        eng.active['open']=eng.active['archive']=True
        assert eng.query(dict(query,audioSource='archive'))['rows'][0]['title']=='Archive'
        search.assert_not_called()
        assert eng.query(dict(query,audioSource='open'))['rows'][0]['title']=='Openverse'
        assert archive.call_count==search.call_count==1
        assert search.call_args.args[0]=='open'
        for provider in ['open','archive']:
            eng.active[provider]=False
            assert eng.query(dict(query,audioSource=provider))['off']
        try:eng.query(dict(query,audioSource='invalid'));raise AssertionError('Unexpected audio source')
        except ValueError:pass
        assert archive.call_count==search.call_count==1
    eng.disk.db.close()
print('PASS per-provider audio selection, disabled sources and invalid requests')

with tempfile.TemporaryDirectory() as temp:
    eng=Engine(Path(temp))
    channel='UC'+'a'*22
    query=dict(action='auto',provider='channelSongs',kind='Music',term='Antidote',artist='Karan Aujla')
    data=dict(items=[dict(id=dict(videoId='fakeId44001'),snippet=dict(title='Antidote',channelId=channel,
                    channelTitle='Karan Aujla')),dict(id=dict(videoId='fakeId44002'),snippet=dict(channelId='other'))])
    with patch.dict(os.environ,{'AFO_YOUTUBE_API_KEY':'','AFO_YOUTUBE_CHANNEL_ID':channel,'AFO_YOUTUBE_PLAYLIST_ID':''}),patch('online.build_opener') as factory:
        assert eng.query(query)['off'] and not factory.called
        os.environ['AFO_YOUTUBE_API_KEY']='demo-credential'
        factory.return_value.open.return_value=BytesIO(json.dumps(data).encode())
        out=eng.query(query)
        assert out==dict(rows=[dict(title='Antidote',artist='Karan Aujla',id='fakeId44001')])
        req=factory.return_value.open.call_args.args[0]
        assert 'demo-credential' not in req.full_url and req.get_header('X-goog-api-key')=='demo-credential'
        assert 'Antidote+Karan+Aujla' in req.full_url and 'channelId='+channel in req.full_url
        assert 'videoEmbeddable=true' in req.full_url and not eng.files
        assert eng.query(query)==out and factory.call_count==1
        os.environ['AFO_YOUTUBE_CHANNEL_ID']='typo'
        assert eng.query(query)['reason']=='channel' and factory.call_count==1
        del os.environ['AFO_YOUTUBE_CHANNEL_ID']
        public=dict(items=data['items']+[dict(id=dict(videoId='fakeId44003'),snippet=dict(
            title='Antidote (Official Video)',channelId='UC'+'b'*22,channelTitle='Other uploader'))])
        factory.return_value.open.return_value=BytesIO(json.dumps(public).encode())
        result=eng.query(dict(query,channelId=channel))
        assert result['rows']==[] and [v['artist'] for v in result['publicMatches']]==['Karan Aujla','Other uploader']
        request=factory.return_value.open.call_args.args[0]
        assert 'channelId=' not in request.full_url and 'q=Antidote+Karan+Aujla' in request.full_url
        assert 'demo-credential' not in str(result) and 'demo-credential' not in request.full_url
        assert eng.query(query)==result and factory.call_count==2 and not eng.files
        os.environ['AFO_YOUTUBE_CHANNEL_ID']=channel
        assert eng.query(query)==out and factory.call_count==2
        eng.active['itunes']=False
        assert eng.query(query)['off']
    eng.disk.db.close()
print('PASS public and channel title and artist metadata, cache, origin and key isolation')

with tempfile.TemporaryDirectory() as temp:
    eng=Engine(Path(temp))
    listing='PL'+'b'*32
    def item(title,owner,ident,privacy='public'):
        return dict(status=dict(privacyStatus=privacy),snippet=dict(title=title,videoOwnerChannelId=channel,
                    videoOwnerChannelTitle=owner,resourceId=dict(videoId=ident)))
    pages=[dict(items=[item('Antidote','Different artist','fakeId44002'),
                       item('Antidote','Karan Aujla','fakeId44003','private')],nextPageToken='next'),
           dict(items=[item('Karan Aujla - Antidote (Official Video)','Label','fakeId44004'),
                       item('On Top','Karan Aujla','fakeId44005','unlisted')])]
    with patch.dict(os.environ,{'AFO_YOUTUBE_API_KEY':'demo-key','AFO_YOUTUBE_CHANNEL_ID':'',
                                 'AFO_YOUTUBE_PLAYLIST_ID':listing}),patch('online.build_opener') as factory:
        factory.return_value.open.side_effect=[BytesIO(json.dumps(x).encode()) for x in pages]
        out=eng.query(dict(query,playlistId='cannot-change'))
        assert out['playlist'] and len(out['rows'])==1 and out['rows'][0]['id']=='fakeId44004'
        assert 'demo-key' not in str(out) and listing not in str(out) and not eng.files
        assert eng.query(dict(query,term='On Top'))['rows'][0]['id']=='fakeId44005'
        assert eng.query(dict(query,artist='Wrong artist'))['rows']==[]
        assert factory.call_count==2 and 'pageToken=next' in factory.return_value.open.call_args.args[0].full_url
        assert 'playlistId='+listing in factory.return_value.open.call_args.args[0].full_url
        os.environ['AFO_YOUTUBE_PLAYLIST_ID']='invalid'
        assert eng.query(query)['off'] and factory.call_count==2
    eng.disk.db.close()
print('PASS shared YouTube playlist, multiple pages, cache, owner-only selection, privacy and artist filtering')
