// Sinkronisasi Google Drive: satu file JSON per kegiatan, perubahan terbaru yang dipakai.
const CLIENT_ID='900650100706-ug0vggqt2lvi0cr4t472251era8dli0q.apps.googleusercontent.com';
const API='https://www.googleapis.com/drive/v3/files', UP='https://www.googleapis.com/upload/drive/v3/files';
let token='', expires=0, running=false, again=false, timer;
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

// login dengan pindah halaman (tanpa pop-up)
const SCOPE='https://www.googleapis.com/auth/drive.file', BACK=location.origin+location.pathname.replace(/index\.html$/,'');
function login(){
  const state=Math.random().toString(36).slice(2)+Date.now().toString(36);
  sessionStorage.setItem('oauth_state',state);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({client_id:CLIENT_ID,redirect_uri:BACK,response_type:'token',scope:SCOPE,state}));
}
function start(){db?sync():setTimeout(start,300)}
function resume(){
  const h=new URLSearchParams(location.hash.slice(1));
  if(h.has('access_token')||h.has('error')){
    history.replaceState(null,'',location.pathname);
    if(h.get('state')!==sessionStorage.getItem('oauth_state'))return status('Login tidak valid, coba lagi.');
    sessionStorage.removeItem('oauth_state');
    if(h.has('error'))return status('Login gagal ('+h.get('error')+').');
    if(!(h.get('scope')||'').split(' ').includes(SCOPE))return status('Izin Drive belum diberikan.');
    sessionStorage.setItem('drive_token',JSON.stringify({token:h.get('access_token'),expires:Date.now()+(h.get('expires_in')-60)*1000}));
  }
  try{({token,expires}=JSON.parse(sessionStorage.getItem('drive_token'))||{token:'',expires:0})}catch(e){}
  if(valid())start();
}
$('drive').onclick=()=>{
  if(valid())return sync();
  if(!navigator.onLine)return status('Sedang offline.');
  login();
};
addEventListener('online',()=>{if(valid())sync()});
resume();
