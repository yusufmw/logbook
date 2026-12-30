const NILAI=['Berorientasi Pelayanan','Akuntabel','Kompeten','Harmonis','Loyal','Adaptif','Kolaboratif'];
const JENIS={
 teknologi:{nama:'Jumlah Teknologi',iki:'Jumlah Teknologi Modernisasi Pertanian yang Adaptif (Teknologi)',butir:'Melakukan penelusuran dan pengelolaan data',isi:'"## A. Dasar Analisis Data Ilmiah", "## B. Pelaksanaan Kegiatan", "## C. Hasil Kegiatan", "## D. Kesimpulan Analisis Data"'},
 petani:{nama:'Petani Penyerap Teknologi',iki:'Jumlah Petani yang Menerapkan Teknologi Digital, Smart Farming, dan Modern (Orang)',butir:'Mengajar/melatih/membimbing yang berkaitan dengan bidang Analis Data Ilmiah',isi:'"## A. Dasar Analisis Data Ilmiah", "## B. Pelaksanaan Kegiatan" (tanggal, tempat, poktan, jumlah petani, materi), "## C. Hasil Penerapan", "## D. Kesimpulan Analisis Data"'},
 lembaga:{nama:'Lembaga',iki:'Jumlah Lembaga Penerap Standar yang Mendapatkan Pendampingan (Lembaga)',butir:'Mengidentifikasi kebutuhan data lintas lembaga',isi:'"## Lampiran I", lalu satu tabel dengan baris |Persyaratan Teknis|Kegiatan Identifikasi|Hasil Identifikasi|Lembaga|, lalu paragraf penjelasan'},
 kedinasan:{nama:'Tugas Kedinasan Lainnya',iki:'Pelaksanaan Tugas Kedinasan Lainnya',butir:'Melaksanakan tugas kedinasan lainnya pada BRMP NTB',isi:'satu bagian "## judul kegiatan (tanggal)" untuk SETIAP kegiatan, urut seperti data'},
 zi:{nama:'ZI',iki:'Nilai Pembangunan Zona Integritas (ZI) Menuju WBK/WBBM',butir:'Penerapan Nilai Dasar (Core Value) ASN BerAKHLAK',isi:'tujuh bagian "## nama nilai", urut seperti data, tiap bagian menjelaskan bagaimana kegiatan itu mencerminkan nilainya'}
};
const get=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch(e){return {}}};
const set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
$('lap').innerHTML=`<details class="card"><summary>Pengaturan profil dan AI</summary>
<label>Nama dan gelar<input id="s_nama"></label><label>NIP<input id="s_nip"></label><label>Jabatan<input id="s_jabatan"></label><label>Tempat tanda tangan<input id="s_kota"></label>
<label>Tanda tangan (PNG)<input type="file" id="s_ttd" accept="image/*"></label><label>Kunci API Gemini<input type="password" id="s_key"></label><label>Model<input id="s_model"></label></details>
<label>Jenis laporan<select id="jenis"></select></label><div class="row"><button id="b1">1. Pilih kegiatan</button></div><div id="slots"></div>
<div class="row"><button id="b2">2. Buat narasi AI</button></div><textarea id="teks" rows="14" aria-label="Narasi laporan"></textarea>
<div class="row"><button class="pri g" id="b3">3. Unduh Word</button></div><p id="info" role="status"></p>`;
const P=Object.assign({nama:'',nip:'',jabatan:'Analis Data Ilmiah Ahli Pertama',kota:'Narmada',model:'gemini-3.8-flash'},get('profil'));
for(const k of ['nama','nip','jabatan','kota','key','model']){$('s_'+k).value=P[k]||'';$('s_'+k).onchange=e=>{P[k]=e.target.value.trim();set('profil',P)}}
$('s_ttd').onchange=async e=>{if(e.target.files[0]){P.ttd=(await pack(e.target.files[0])).data;set('profil',P)}};
for(const k in JENIS)$('jenis').add(new Option(JENIS[k].nama,k));
const info=t=>$('info').textContent=t, J=()=>$('jenis').value, M=()=>$('rmonth').value, key=()=>'draf-'+M()+'-'+J();
const month=()=>inMonth(M()).sort((a,b)=>(a.tanggal+a.waktu).localeCompare(b.tanggal+b.waktu));
let ids=[];
const chosen=()=>ids.map(i=>items.find(x=>x.id===i));
const save=()=>set(key(),{ids,teks:$('teks').value});
function slots(){
  const box=$('slots');box.textContent='';
  if(J()==='kedinasan'){ids=month().filter(x=>x.dinas==='Dinas').map(x=>x.id);box.append(el('p',ids.length+' kegiatan dinas dipakai otomatis.'));return}
  const labels=J()==='zi'?NILAI:['Kegiatan'];ids.length=labels.length;
  labels.forEach((n,i)=>{
    const l=el('label',n),s=el('select');s.add(new Option('— pilih —',''));
    for(const x of month())s.add(new Option(x.tanggal.slice(8)+' · '+x.judul+' ('+x.foto.length+' foto)',x.id));
    s.value=ids[i]||'';s.onchange=()=>{ids[i]=s.value;save()};l.append(s);box.append(l);
  });
}
function load(){const d=get(key());ids=d.ids||[];$('teks').value=d.teks||'';slots();info('')}
$('jenis').onchange=load;$('rmonth').addEventListener('change',load);$('teks').oninput=save;
document.querySelector('[data-v=laporan]').addEventListener('click',load);

async function ai(parts,json){
  if(!P.key)throw new Error('Isi kunci API Gemini di Pengaturan.');
  const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+P.model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':P.key},
    body:JSON.stringify({contents:[{parts}],generationConfig:json?{responseMimeType:'application/json'}:{}})});
  const j=await r.json();
  if(!r.ok)throw new Error(j.error?.message||r.status);
  return j.candidates[0].content.parts.filter(p=>p.text&&!p.thought).map(p=>p.text).join('');
}
const brief=x=>({id:x.id,tanggal:x.tanggal,judul:x.judul,tempat:x.tempat,isi:x.isi,poktan:x.poktan,petani:x.jumlah,jenis:x.dinas});
async function run(btn,fn){btn.disabled=true;info('Memproses…');try{await fn()}catch(e){info('Gagal: '+e.message)}btn.disabled=false}
$('b1').onclick=e=>run(e.target,async()=>{
  if(!month().length)throw new Error('Belum ada kegiatan di bulan ini.');
  if(J()!=='kedinasan'){
    const n=J()==='zi'?7:1;
    const t=await ai([{text:'Pilih kegiatan untuk laporan "'+JENIS[J()].iki+'". Kembalikan JSON {"ids":[...]} berisi '+n+' id'+(n>1?' berbeda, urut sesuai nilai: '+NILAI.join(', '):'')+'. Cari kecocokan terdekat yang masih jujur; pakai "" hanya jika benar-benar tidak ada.\n'+JSON.stringify(month().map(brief))}],true);
    const ok=new Set(month().map(x=>x.id)),used=new Set();
    ids=JSON.parse(t).ids.slice(0,n).map(i=>ok.has(i)&&!used.has(i)?(used.add(i),i):'');
  }
  slots();save();
  const kosong=J()==='kedinasan'?!ids.length:ids.filter(Boolean).length<(J()==='zi'?7:1);
  info(kosong?'⚠ Ada yang belum mendapat kegiatan. Silakan pilih sendiri.':'Periksa pilihan, lalu buat narasi.');
});
$('b2').onclick=e=>run(e.target,async()=>{
  const c=chosen();if(!c.length||c.some(x=>!x))throw new Error('Pilihan kegiatan belum lengkap.');
  if($('teks').value&&!e.target.dataset.ok){e.target.dataset.ok=1;return info('Narasi lama akan diganti. Ketuk sekali lagi untuk lanjut.')}
  delete e.target.dataset.ok;
  const j=JENIS[J()], parts=[{text:'Tulis isi laporan SKP bulanan berbahasa Indonesia formal pemerintahan, sudut pandang '+P.jabatan+' di BRMP NTB. IKI: '+j.iki+'. Susunan: '+j.isi+'. Format: judul bagian diawali "## ", paragraf biasa, baris tabel diawali dan diakhiri "|" tanpa baris pemisah. Jangan pakai markdown lain. Jangan mengarang angka, nama, atau hasil yang tidak ada di data atau materi.\nData:\n'+JSON.stringify(c.map((x,i)=>({...brief(x),nilai:J()==='zi'?NILAI[i]:undefined})))}];
  for(const x of c)for(const f of x.materi){const m=f.data.match(/^data:(application\/pdf|image\/[\w+.-]+|text\/plain);base64,(.*)$/);if(m)parts.push({inline_data:{mime_type:m[1],data:m[2]}})}
  $('teks').value=await ai(parts);save();info('Narasi jadi. Periksa dan edit sebelum diunduh.');
});

const D=docx, FONT='Tahoma';
const par=(t,o={})=>new D.Paragraph({alignment:o.a||'both',pageBreakBefore:o.br,indent:o.in?{firstLine:720}:undefined,spacing:{line:o.one?240:360,after:80},children:[new D.TextRun({text:t,bold:o.b})]});
const mid=(t,o={})=>par(t,{a:'center',b:true,one:true,...o});
const table=rows=>new D.Table({width:{size:100,type:'pct'},rows:rows.map((r,i)=>new D.TableRow({children:r.map(c=>new D.TableCell({margins:{left:80,right:80},children:[par(String(c),{a:'left',b:!i,one:true})]}))}))});
async function pic(src,w){
  const i=new Image();i.src=src;await i.decode();
  const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);
  const bin=atob(c.toDataURL('image/png').split(',')[1]);
  return new D.ImageRun({type:'png',data:Uint8Array.from(bin,x=>x.charCodeAt(0)),transformation:{width:w,height:Math.round(w*i.height/i.width)}});
}
const center=runs=>new D.Paragraph({alignment:'center',children:runs});
async function photos(list,w){const r=[];for(const f of list)if(f.data.startsWith('data:image/'))r.push(await pic(f.data,w),new D.TextRun(' '));return center(r)}
async function sign(label){
  const r=[par(label,{a:'right',one:true})];
  r.push(P.ttd?new D.Paragraph({alignment:'right',children:[await pic(P.ttd,110)]}):par(' '),par(P.nama,{a:'right',one:true}),par('NIP. '+P.nip,{a:'right',one:true}));
  return r;
}
$('b3').onclick=e=>run(e.target,async()=>{
  const type=J(),j=JENIS[type],c=chosen(),text=$('teks').value.trim();
  if(!P.nama||!P.nip)throw new Error('Isi nama dan NIP di Pengaturan.');
  if(!text||!c.length||c.some(x=>!x))throw new Error('Lengkapi pilihan kegiatan dan narasi.');
  const S=(await (await fetch('static.json')).json())[type];
  const [y,m]=M().split('-'),bulan=new Date(y,m-1).toLocaleDateString('id-ID',{month:'long'});
  const fill=t=>t.replaceAll('{bulan}',bulan).replaceAll('{tahun}',y);
  const out=[mid('LAPORAN PELAKSANAAN KEGIATAN'),mid('PERIODE '+bulan.toUpperCase()+' '+y),par(' '),mid(j.iki),par(' '),await photos([{data:await logo('logo-kementan.png')}],110),par(' '),mid(P.nama.toUpperCase()),mid('NIP. '+P.nip),mid(P.jabatan),par(' '),await photos([{data:await logo('logo-agro.png')}],100),par(' '),
    ...['KEMENTERIAN PERTANIAN','BADAN PERAKITAN DAN MODERNISASI PERTANIAN','BALAI BESAR PENERAPAN MODERNISASI PERTANIAN NTB',y].map(t=>mid(t)),
    mid('KATA PENGANTAR',{br:true}),...S.kata.map(t=>par(fill(t),{in:true})),...await sign(P.kota+', '+bulan+' '+y)];
  const bab=(title,arr,br)=>{if(arr.length)out.push(mid(title,{br}),...arr.map(t=>par(fill(t),{in:true})))};
  bab('BAB I PENDAHULUAN',S.latar,true);bab('Tujuan',S.tujuan);
  const n=type==='zi'?7:1;
  out.push(mid('LAPORAN KEGIATAN BULAN '+bulan.toUpperCase()+' '+y,{br:true}),table([['No','IKI','Butir Kegiatan','Target','Realisasi','%'],[1,j.iki,j.butir,n+(type==='zi'?' Nilai':' Laporan'),n+(type==='zi'?' Nilai':' Laporan'),'100']]),...await sign('Penyusun Laporan'));
  const multi=type==='zi'||type==='kedinasan';
  let sec=-1,rows=[],first=true;
  const flush=async()=>{if(rows.length){out.push(table(rows));rows=[]}};
  const sectionPhotos=async()=>{if(multi&&sec>=0&&c[sec])out.push(await photos(c[sec].foto,230))};
  for(const line of text.split('\n').map(s=>s.trim()).filter(Boolean)){
    if(line.startsWith('|')){if(!/^[|\s:-]+$/.test(line))rows.push(line.split('|').slice(1,-1).map(s=>s.trim()));continue}
    await flush();
    if(line.startsWith('## ')){await sectionPhotos();sec++;out.push(par(line.slice(3),{b:true,br:first,a:'left'}));first=false}
    else out.push(par(line.replaceAll('**',''),{in:true}));
  }
  await flush();await sectionPhotos();
  if(!multi){out.push(mid('Dokumentasi Kegiatan',{br:true}));out.push(await photos(c.flatMap(x=>x.foto),230))}
  const surat=c.flatMap(x=>x.surat),img=surat.filter(f=>f.data.startsWith('data:image/'));
  for(const f of img)out.push(new D.Paragraph({pageBreakBefore:true,alignment:'center',children:[await pic(f.data,560)]}));
  bab('BAB III PENUTUP',S.penutup||[],true);
  const file=new D.Document({styles:{default:{document:{run:{font:FONT,size:22}}}},sections:[{properties:{page:{size:{width:12240,height:15840}}},children:out}]});
  const u=URL.createObjectURL(await D.Packer.toBlob(file)),a=el('a');a.href=u;a.download=j.nama+' - '+bulan+' '+y+'.docx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
  const kurang=multi&&type==='zi'?c.filter(x=>x.foto.length<2).length:(!multi&&c[0].foto.length<2)||(type==='kedinasan'&&c.flatMap(x=>x.foto).length<2);
  info('Word diunduh.'+(kurang?' ⚠ Foto belum memenuhi minimal 2.':'')+(surat.length>img.length?' ⚠ Surat tugas PDF tidak ikut, lampirkan manual.':''));
});
async function logo(n){const b=await (await fetch(n)).blob();return read(b)}
load();
