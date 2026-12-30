// Sinkronisasi Google Drive: satu file JSON per kegiatan, perubahan terbaru yang dipakai.
const CLIENT_ID='900650100706-ug0vggqt2lvi0cr4t472251era8dli0q.apps.googleusercontent.com';
const API='https://www.googleapis.com/drive/v3/files', UP='https://www.googleapis.com/upload/drive/v3/files';
let token='', expires=0, client=null, running=false, again=false, timer;
const status=t=>$('dstat').textContent=t;
const valid=()=>token&&Date.now()<expires;

async function api(url,opt={}){
  const r=await fetch(url,{...opt,headers:{...opt.headers,Authorization:'Bearer '+token}});
  if(r.status===401)token='';
  if(!r.ok)throw new Error('Drive '+r.status);
  return r;
}
async function list(q){
  let out=[],page='';
  do{
    const p=new URLSearchParams({q,pageSize:'1000',orderBy:'createdTime',fields:'nextPageToken,files(id,appProperties)'});
    if(page)p.set('pageToken',page);
    const j=await (await api(API+'?'+p)).json();
    out=out.concat(j.files);page=j.nextPageToken;
  }while(page);
  return out;
}
async function folder(){
  const f=await list("name='Log Book Harian' and mimeType='application/vnd.google-apps.folder' and trashed=false");
  if(f.length)return f[0].id;
  const r=await api(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Log Book Harian',mimeType:'application/vnd.google-apps.folder'})});
  return (await r.json()).id;
}
async function upload(x,fileId,dir){
  const meta={name:'kegiatan-'+(x.tanggal||'terhapus')+'-'+x.id+'.json',appProperties:{id:x.id,updated:String(x.updated||1)}};
  if(!fileId)meta.parents=[dir];
  const start=await api(UP+(fileId?'/'+fileId:'')+'?uploadType=resumable',{method:fileId?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)});
  await api(start.headers.get('Location'),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(x)});
}
const localAll=()=>tx('readonly',s=>s.getAll());

async function sync(){
  if(!db)return status('Penyimpanan browser tidak tersedia, sinkronisasi dibatalkan.');
  if(!valid()||!navigator.onLine)return status('Belum tersinkron. Ketuk “Sinkronkan Drive” saat online.');
  if(running){again=true;return}
  running=true;status('Menyinkronkan…');
  try{
    const dir=await folder(), remote=new Map();
    for(const f of await list("'"+dir+"' in parents and trashed=false")){
      const p=f.appProperties;if(!p||!p.id)continue;
      const v={file:f.id,updated:+p.updated};
      if(!remote.has(p.id)||remote.get(p.id).updated<v.updated)remote.set(p.id,v);
    }
    const local=new Map((await localAll()).map(x=>[x.id,x]));
    for(const x of local.values()){
      const r=remote.get(x.id);
      if(r?(x.updated||1)>r.updated:!x.deleted)await upload(x,r&&r.file,dir);
    }
    for(const [id,r] of remote){
      if(local.has(id)&&(local.get(id).updated||1)>=r.updated)continue;
      const x=await (await api(API+'/'+r.file+'?alt=media')).json();
      const now=(await localAll()).find(i=>i.id===id);
      if(now&&(now.updated||1)>=r.updated)continue;
      await tx('readwrite',s=>s.put(x));
    }
    items=(await localAll()).filter(x=>!x.deleted);render();
    status('Tersinkron '+new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}));
  }catch(e){status('Sinkronisasi gagal ('+e.message+'). Data tetap aman di perangkat.')}
  running=false;
  if(again){again=false;sync()}
}
// dipanggil setelah simpan atau hapus
function changed(){status('Ada perubahan yang belum tersinkron.');clearTimeout(timer);timer=setTimeout(sync,1500)}

function loadGoogle(){
  if(window.google?.accounts)return;
  const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';
  s.onload=()=>{client=google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope:'https://www.googleapis.com/auth/drive.file',
    callback:r=>{
      if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,'https://www.googleapis.com/auth/drive.file'))return status('Izin Drive belum diberikan ('+(r.error||'kotak izin Drive tidak dicentang')+').');
      token=r.access_token;expires=Date.now()+(r.expires_in-60)*1000;sync();
    },
    error_callback:e=>status(e.type==='popup_failed_to_open'?'Jendela login gagal dibuka (popup_failed_to_open).':e.type==='popup_closed'?'Jendela login tertutup sebelum izin selesai (popup_closed).':'Login gagal ('+e.type+': '+e.message+').')})};
  s.onerror=()=>s.remove();
  document.head.append(s);
}
$('drive').onclick=()=>{
  if(valid())return sync();
  if(!client){loadGoogle();return status(navigator.onLine?'Menyiapkan login, ketuk sekali lagi.':'Sedang offline.')}
  client.requestAccessToken();
};
addEventListener('online',()=>{loadGoogle();if(valid())sync()});
loadGoogle();
