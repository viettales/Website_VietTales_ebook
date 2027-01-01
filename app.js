(() => {
const $=id=>document.getElementById(id);
let db=null,user=null,admin=false,mode='login',stories=[],imagePath=null,audioPath=null,videoPath=null,favorites=[];
let audioFile=null;
let videoFile=null;
  if (window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY) {
  db = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_ANON_KEY
  );
}
let storyHtml='',storyTextSnapshot='';
const routes={
  'Truyền Thuyết':'truyen-thuyet',
  'Truyện Cười':'truyen-cuoi',
  'Truyện Cổ Tích':'truyen-co-tich',
  'Truyện Giải Thích Địa Phương':'truyen-dia-phuong',
  'Truyện Ngụ Ngôn':'truyen-ngu-ngon'
};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s,error=false){
  let t=$('toast');

  if(!t){
    t=document.createElement('div');
    t.id='toast';
    t.setAttribute('role','status');
    t.setAttribute('aria-live','polite');
    document.body.appendChild(t);
  }

  t.textContent=s;
  t.className='show'+(error?' error':'');

  setTimeout(()=>{
    t.className='';
  },3500);
}
function page(key){
  document.querySelectorAll('.page').forEach(
    p=>p.classList.toggle('active',p.dataset.section===key)
  );

  document.querySelectorAll('nav a').forEach(
    a=>a.classList.toggle('active',a.dataset.page===key)
  );

  $('nav').classList.remove('open');
  scrollTo({top:0,behavior:'smooth'});

  if(key==='ban-do-so'){
    initFolkMap();

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if(folkMap){
          folkMap.invalidateSize({pan:false});

          if(!$('map-region')?.value){
            showWholeVietnam();
          }
        }
      });
    });
  }
}



/* ===== BAN DO SO VIETALES ===== */
let folkMap = null;
let folkMarkers = [];
let folkIslandMarkers = [];
const folkRegions = {
  'tra-vinh': {
    name: 'Trà Vinh',
    center: [9.93, 106.34],
    bounds: [9.45, 10.35, 105.95, 106.75]
  },
  'ben-tre': {
    name: 'Bến Tre',
    center: [10.24, 106.38],
    bounds: [9.75, 10.45, 105.95, 106.85]
  },
  'vinh-long': {
    name: 'Vĩnh Long',
    center: [10.25, 105.97],
    bounds: [9.75, 10.55, 105.55, 106.35]
  }
};
let vietnamBoundaryLayer = null;
let folkRegionMarkersLayer = null;
let vietnamBoundaryLoading = false;
function removeVietnamBoundaries() {
  if (folkMap && vietnamBoundaryLayer) {
    folkMap.removeLayer(vietnamBoundaryLayer);
  }

  vietnamBoundaryLayer = null;
  vietnamBoundaryLoading = false;
}


function renderHistoricalRegionMarkers() {
  if (!folkMap || folkRegionMarkersLayer) return;

  folkRegionMarkersLayer = L.layerGroup().addTo(folkMap);

  const places = [
    {
      key: 'tra-vinh',
      name: 'Trà Vinh trước đây',
      position: [9.93, 106.34],
       color: '#A64B3C',
      bounds: [[9.45, 10.35], [105.95, 106.75]]
    },
    {
      key: 'ben-tre',
      name: 'Bến Tre trước đây',
      position: [10.24, 106.38],
        color: '#4F805B',
      bounds: [[9.75, 10.45], [105.95, 106.85]]
    },
    {
      key: 'vinh-long',
      name: 'Vĩnh Long trước đây',
      position: [10.25, 105.97],
        color: '#C08B36',
      bounds: [[9.75, 10.55], [105.55, 106.35]]
    }
  ];

  places.forEach(function (place) {
const marker = L.circleMarker(place.position, {
  radius: 12,
  stroke: true,
  color: '#ffffff',
  weight: 3,
  fill: true,
  fillColor: place.color,
  fillOpacity: 1,
  opacity: 1
})

marker.bindTooltip(place.name, {
  permanent: true,
  direction: 'top',
  offset: [0, -10],
  className: 'folk-island-label'
});

    marker.bindPopup(
      '<strong>' + place.name + '</strong><br>' +
      'Khu vực văn hóa được ghi nhận theo địa danh lịch sử.'
    );

   marker.on('click', function () {
  const selector = $('map-region');

  if (selector) selector.value = place.key;

  renderFolkMapMarkers();

  folkMap.stop();

  const region = folkRegions[place.key];

  if (region && region.bounds) {
    const [minLat, maxLat, minLng, maxLng] = region.bounds;

    folkMap.fitBounds(
      [[minLat, minLng], [maxLat, maxLng]],
     {
  padding: [30, 30],
  maxZoom: 11,
  animate: true,
  duration: 0.8
}
    );
  } else {
    folkMap.setView(place.position, 9, { animate: false });
  }

  marker.openPopup();
});

    folkRegionMarkersLayer.addLayer(marker);
  });
}

function getIllustrativePoint(story) {
  const region = folkRegions[story.region];

  if (!region || !region.bounds) return null;

  const [minLat, maxLat, minLng, maxLng] = region.bounds;

  // Tạo mã ngẫu nhiên ổn định theo mã truyện.
  const key = String(story.id || story.title);
  let hash1 = 0;
  let hash2 = 0;

  for (let i = 0; i < key.length; i++) {
    hash1 = (hash1 * 31 + key.charCodeAt(i)) >>> 0;
    hash2 = (hash2 * 37 + key.charCodeAt(i) * 7) >>> 0;
  }

  // Tạo hai giá trị phân bố khác nhau.
  const latRatio = (hash1 % 10000) / 10000;
  const lngRatio = (hash2 % 10000) / 10000;

  // Chừa một khoảng nhỏ ở mép vùng bản đồ.
  const margin = 0.08;

  const lat = minLat + (maxLat - minLat) *
    (margin + latRatio * (1 - 2 * margin));

  const lng = minLng + (maxLng - minLng) *
    (margin + lngRatio * (1 - 2 * margin));

  return [lat, lng];
}



function getStoryMapPoint(story) {
  if (!story.is_published || !story.region) return null;
  if (!folkRegions[story.region]) return null;

  if (story.map_mode === 'real') {
    if (
      story.latitude === null ||
      story.latitude === undefined ||
      story.latitude === '' ||
      story.longitude === null ||
      story.longitude === undefined ||
      story.longitude === ''
    ) return null;

    const lat = Number(story.latitude);
    const lng = Number(story.longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

    const [minLat, maxLat, minLng, maxLng] =
      folkRegions[story.region].bounds;

    // Không hiển thị điểm nằm ngoài phạm vi tham khảo của khu vực.
    if (
      lat < minLat || lat > maxLat ||
      lng < minLng || lng > maxLng
    ) return null;

    return { lat, lng, illustrative: false };
  }

  if (story.map_mode === 'illustrative') {
    const point = getIllustrativePoint(story);

    if (!point) return null;

    return {
      lat: point[0],
      lng: point[1],
      illustrative: true
    };
  }

  return null;
}


function initFolkMap() {
  const el = $('folk-map');

  if (!el || !window.L) {
    console.error('Không tìm thấy vùng bản đồ hoặc thư viện Leaflet.');
    return;
  }

  if (!folkMap) {
    folkMap = L.map(el);


L.tileLayer(
  'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=cb1_4udb_1_6d5e613e93cae3b825d0c334',
  {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; CARTO',
    maxZoom: 20
  }
).addTo(folkMap);

    removeVietnamBoundaries();
    renderHistoricalRegionMarkers();

    const islands = [
      {
        name: 'Quần đảo Hoàng Sa',
        position: [16.5, 112.0]
      },
      {
        name: 'Quần đảo Trường Sa',
        position: [8.6, 111.9]
      }
    ];

    islands.forEach(island => {
    const marker = L.marker(island.position).addTo(folkMap);

      marker.bindTooltip(island.name, {
        permanent: true,
        direction: 'right',
        offset: [8, 0],
        className: 'folk-island-label'
      });

      folkIslandMarkers.push(marker);
    });

    const filter = $('map-region');

    if (filter) {
      filter.addEventListener('change', filterFolkMap);
    }

    $('map-zoom-in')?.addEventListener('click', () => {
      folkMap.zoomIn();
    });

   $('map-zoom-out')?.addEventListener('click', () => {
  folkMap.zoomOut();
});

    $('map-show-all')?.addEventListener('click', () => {
      if (filter) filter.value = '';
      renderFolkMapMarkers();
      showWholeVietnam();
    });

    $('map-reset')?.addEventListener('click', () => {
      if (filter) filter.value = '';
      renderFolkMapMarkers();
      showWholeVietnam();
    });
  }

   renderFolkMapMarkers();

  requestAnimationFrame(() => {
    if (folkMap) {
      folkMap.invalidateSize();

      if (!$('map-region')?.value) {
        showWholeVietnam();
      }
    }
  });
}

function showWholeVietnam() {
  if (!folkMap) return;

  folkMap.setView(
    [10.05, 106.2],
    9,
    {
      animate: true,
      duration: 0.8
    }
  );
}

function renderFolkMapMarkers() {
  const status = $('map-status');
  const filter = $('map-region');

  if (!folkMap) return;

  folkMarkers.forEach(marker => marker.remove());
  folkMarkers = [];

  const area = filter?.value || 'all';

  const regionNames = {
    'tra-vinh': 'Trà Vinh trước đây',
    'ben-tre': 'Bến Tre trước đây',
    'vinh-long': 'Vĩnh Long trước đây'
  };

  const places = stories
    .filter(s => s.is_published && s.region in regionNames)
    .map(s => {
      const point = getStoryMapPoint(s);

      if (!point) return null;

      return {
        id: s.id,
        title: s.title || 'Truyện dân gian',
        area: s.region,
        areaLabel: regionNames[s.region],
        place: s.place_name || s.street || 'Địa danh địa phương',
        description: s.summary || 'Truyện dân gian gắn với địa phương.',
        lat: point.lat,
        lng: point.lng,
        story: s,
        illustrative: point.illustrative
      };
    })
    .filter(p => p && (area === 'all' || p.area === area));

  places.forEach(place => {
    const note = place.illustrative
      ? '<p><i>Vị trí minh họa, không phải tọa độ thực tế.</i></p>'
      : '';

    const popup = `
      <div class="folk-popup">
        <h3 class="folk-popup-title">${esc(place.title)}</h3>
        <p class="folk-popup-region">${esc(place.areaLabel)}</p>
        <p class="folk-popup-desc">
          <b>Địa danh:</b> ${esc(place.place)}<br>
          ${esc(place.description)}
        </p>
        ${note}
        <button
          type="button"
          class="folk-popup-read"
          data-story="${esc(place.id)}">
          Đọc truyện này →
        </button>
      </div>
    `;

    const marker = L.marker([place.lat, place.lng])
      .addTo(folkMap)
      .bindPopup(popup);

    folkMarkers.push(marker);
  });

  if (status) {
    status.textContent = places.length
      ? `Đang hiển thị ${places.length} địa điểm truyện trên bản đồ.`
      : 'Chưa có truyện được gắn địa điểm trong khu vực này.';
  }


  if (area === 'all') {
    showWholeVietnam();
  } else {
    const region = folkRegions[area];

    if (region && region.bounds) {
      const [minLat, maxLat, minLng, maxLng] = region.bounds;

      folkMap.stop();

      folkMap.fitBounds(
        [[minLat, minLng], [maxLat, maxLng]],
        {
          padding: [30, 30],
          maxZoom: 13,
          animate: true,
          duration: 0.8
        }
      );
    }
  }

  


}


function filterFolkMap() {
  renderFolkMapMarkers();
}


function isFavorite(id){
  return favorites.includes(String(id));
}

async function loadFavorites(){
  favorites=[];

  if(!db||!user){
    updateProfileUI();
    render();
    return;
  }

  let {data,error}=await db
    .from('user_favorites')
    .select('story_id')
    .eq('user_id',user.id);

  if(error){
    console.error('Lỗi tải truyện yêu thích:',error);
    toast('Không tải được truyện yêu thích.',true);
    return;
  }

  favorites=(data||[]).map(x=>String(x.story_id));

  updateProfileUI();
  render();
}
function card(s){
  let d=new DOMParser().parseFromString(
    s.content||'','text/html'
  );

  let text=d.body.textContent.trim();
  let excerpt=s.summary||text.slice(0,140);
  let favorite=isFavorite(s.id);

  return `<article class="card" tabindex="0" data-story="${esc(s.id)}">
    <div class="cover">
      ${s.image_url
        ?`<img src="${esc(s.image_url)}" alt="${esc(s.title)}">`
        :'✦'}
    </div>
    <div class="card-body">
      <span class="tag">${esc(s.category)}</span>
      <button
        type="button"
        class="favorite-btn"
        data-favorite="${esc(s.id)}"
        aria-pressed="${favorite}"
        aria-label="${favorite?'Bỏ yêu thích':'Thêm vào yêu thích'}"
      >${favorite?'♥':'♡'}</button>
      <h3>${esc(s.title)}</h3>
      <p>${esc(excerpt.slice(0,150))}${excerpt.length>150?'…':''}</p>
      <span class="read">ĐỌC CÂU CHUYỆN →</span>
    </div>
  </article>`;
}

function normalize(s){
  return String(s??'')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'')
    .replace(/đ/g,'d')
    .replace(/Đ/g,'D')
    .toLowerCase()
    .trim();
}

  
function normalizeRegion(value) {
  const v = normalize(value).replace(/[^a-z0-9]/g, '');

  if (v.includes('travinh')) return 'tra-vinh';
  if (v.includes('bentre')) return 'ben-tre';
  if (v.includes('vinhlong')) return 'vinh-long';

  return '';
}


function renderSearch(){
  const input=$('search-input');
  const category=$('search-category');
  const region=$('search-region');
  const sort=$('search-sort');
  const results=$('search-results');
  const status=$('search-status');
  const clear=$('clear-search');

  if(!input||!category||!results||!status||!clear)return;

const q=normalize(input.value);
const c=category.value;
const r=region?region.value:'';
const words=q.split(/\s+/).filter(Boolean);
const order=sort?sort.value:'relevance';

console.log('KIỂM TRA TÌM KIẾM TỈNH:', {
  tinhDangChon: r,
  cacGiaTriTinhTrongDatabase: [...new Set(stories.map(s => s.region))],
  ketQuaTheoTinh: stories
    .filter(s => normalizeRegion(s.region) === r)
    .map(s => ({
      tenTruyen: s.title,
      tinhGoc: s.region,
      tinhSauChuanHoa: normalizeRegion(s.region),
      daXuatBan: s.is_published
    }))
});
clear.hidden=!input.value.trim()&&!c&&!r;
if(!q&&!c&&!r){
  results.innerHTML='';
  status.textContent='';
  return;
}

  const found=stories
    .filter(s=>{
     if(!s.is_published)return false;
if(c&&s.category!==c)return false;

if(r&&normalizeRegion(s.region)!==r)return false;

      const doc=new DOMParser().parseFromString(
        s.content||'','text/html'
      );

      const title=normalize(s.title);
      const summary=normalize(s.summary);
      const cat=normalize(s.category);
      const content=normalize(doc.body.textContent);
      const author=normalize(s.author_name);

    const place = normalize(s.place_name);
const ward = normalize(s.ward);
const street = normalize(s.street);
const regionName = normalize(s.region);

const all = [
  title,
  summary,
  cat,
  content,
  author,
  place,
  ward,
  street,
  regionName
].join(' ');
      return words.every(w=>all.includes(w));
    })
    .map(s=>{
      const doc=new DOMParser().parseFromString(
        s.content||'','text/html'
      );

      const title=normalize(s.title);
      const summary=normalize(s.summary);
      const cat=normalize(s.category);
      const content=normalize(doc.body.textContent);
      const author=normalize(s.author_name);

      let score=0;

      for(const w of words){
        if(title===w)score+=100;
        else if(title.startsWith(w))score+=50;
        else if(title.includes(w))score+=30;

        if(summary.includes(w))score+=10;
        if(cat.includes(w))score+=6;
        if(author.includes(w))score+=3;
        if(content.includes(w))score+=1;
      }

      if(q&&title===q)score+=100;
      else if(q&&title.startsWith(q))score+=40;

      return {...s,_score:score};
    });

  if(order==='title'){
    found.sort((a,b)=>
      normalize(a.title).localeCompare(normalize(b.title),'vi')
    );
  }else if(order==='newest'){
    found.sort((a,b)=>
      (Date.parse(b.updated_at||b.created_at||'')||0)-
      (Date.parse(a.updated_at||a.created_at||'')||0)
    );
  }else{
    found.sort((a,b)=>b._score-a._score);
  }

  if(found.length){
    results.innerHTML=found.map(card).join('');
    status.textContent=`Tìm thấy ${found.length} truyện phù hợp.`;
  }else{
    results.innerHTML=
      '<div class="empty"><b>Chưa tìm thấy truyện phù hợp</b><p>Em thử bỏ bớt từ khóa hoặc chọn thể loại khác nhé.</p></div>';
    status.textContent='Không tìm thấy truyện nào phù hợp.';
  }
}



function render(){
  let pub=stories.filter(s=>s.is_published);
  let feat=pub.filter(s=>s.is_featured);

  $('featured').innerHTML=feat.length
    ?feat.slice(0,6).map(card).join('')
    :empty();

  document.querySelectorAll('.category-grid').forEach(el=>{
    let a=pub.filter(s=>s.category===el.dataset.category);
    el.innerHTML=a.length?a.map(card).join(''):empty();
  });

  let favoriteBox=$('favorite-stories');

  if(favoriteBox){
    let saved=pub.filter(s=>isFavorite(s.id));

    favoriteBox.innerHTML=saved.length
      ?saved.map(card).join('')
      :'<div class="empty"><b>Chưa có truyện yêu thích</b>Hãy nhấn ♡ ở truyện bạn muốn lưu lại nhé.</div>';
  }

  renderSearch();
}



async function load(){
  if(!db){
    console.error('Supabase chưa kết nối');
    render();
    return;
  }

  let {data,error}=await db
    .from('stories')
    .select('*')
    .eq('is_published',true)
    .order('created_at',{ascending:false});
console.log('TRUYỆN TẢI ĐƯỢC:', data);
console.log('LỖI SUPABASE:', error);

if (error) {
  console.error(error);
  render();
  return;
}

stories = data || [];

console.table(stories.map(s => ({
  title: s.title,
  published: s.is_published,
  region: s.region,
  map_mode: s.map_mode,
  place: s.place_name
})));

render();
}

function modal(id,open){$(id).hidden=!open;document.body.style.overflow=open?'hidden':''}
  // ===== QUẢN LÝ ẢNH BÌA TRANG CHỦ =====

function setHomeCover(url){
  const img = $('home-cover-image');
  if(!img)return;

  const art = img.closest('.art');
  if(!art)return;

  const fallback = art.querySelectorAll(
    '.sun, .mountain, .book, i'
  );

  function showFallback(){
    img.hidden = true;
    fallback.forEach(el => el.style.display = '');
  }

  if(!url){
    img.removeAttribute('src');
    showFallback();
    return;
  }

  img.onload = ()=>{
    img.hidden = false;
    fallback.forEach(el => el.style.display = 'none');
  };

  img.onerror = ()=>{
    showFallback();
    console.error('Không tải được ảnh bìa trang chủ.');
  };

  img.src = url;
}

async function loadHomeCover(){
  if(!db)return;

  const {data,error} = await db
    .from('site_settings')
    .select('value')
    .eq('key','home_cover_url')
    .maybeSingle();

  if(error){
    console.error('Lỗi tải ảnh bìa:',error);
    return;
  }

  setHomeCover(data?.value || '');
}

async function loadHomeCoverSettings(){
  const message = $('home-cover-message');
  const preview = $('home-cover-preview');
  const placeholder = $('home-cover-placeholder');

  if(!db || !admin)return;

  if(message)message.textContent = 'Đang tải cài đặt...';

  const {data,error} = await db
    .from('site_settings')
    .select('value')
    .eq('key','home_cover_url')
    .maybeSingle();

  if(error){
    if(message)message.textContent =
      'Không tải được cài đặt: '+error.message;
    return;
  }

  const url = data?.value || '';

  if(preview){
    if(url){
      preview.src = url;
      preview.hidden = false;
      if(placeholder)placeholder.hidden = true;
    }else{
      preview.removeAttribute('src');
      preview.hidden = true;
      if(placeholder)placeholder.hidden = false;
    }
  }

  if(message)message.textContent = '';
}

async function saveHomeCover(){
  const input = $('home-cover-upload');
  const message = $('home-cover-message');
  const button = $('save-home-cover');

  const file = input?.files?.[0];

  if(!db || !admin || !user){
    message.textContent = 'Vui lòng đăng nhập tài khoản quản trị.';
    return;
  }

  if(!file){
    message.textContent = 'Em hãy chọn ảnh bìa trước nhé.';
    return;
  }

  const types = {
    'image/jpeg':'jpg',
    'image/png':'png',
    'image/webp':'webp'
  };

  if(!types[file.type]){
    message.textContent = 'Chỉ hỗ trợ ảnh JPG, PNG hoặc WEBP.';
    return;
  }

  if(file.size > 5*1024*1024){
    message.textContent = 'Ảnh bìa cần nhỏ hơn 5 MB.';
    return;
  }

  button.disabled = true;
  message.textContent = 'Đang tải ảnh lên...';

  try{
    const ext = types[file.type];
    const path =
      `${user.id}/home-cover-${crypto.randomUUID()}.${ext}`;

    const upload = await db.storage
      .from('story-images')
      .upload(path,file,{
        contentType:file.type,
        upsert:false
      });

    if(upload.error)throw upload.error;

    const url = db.storage
      .from('story-images')
      .getPublicUrl(path).data.publicUrl;

    const {error} = await db
      .from('site_settings')
      .update({
        value:url,
        updated_at:new Date().toISOString()
      })
      .eq('key','home_cover_url');

    if(error)throw error;

    setHomeCover(url);

    const preview = $('home-cover-preview');
    const placeholder = $('home-cover-placeholder');

    preview.src = url;
    preview.hidden = false;

    if(placeholder)placeholder.hidden = true;

    input.value = '';

    message.textContent = 'Đã cập nhật ảnh bìa thành công!';
    toast('Đã thay đổi ảnh bìa trang chủ.');

  }catch(err){
    console.error('Lỗi lưu ảnh bìa:',err);
    message.textContent =
      'Không thể lưu ảnh bìa: '+err.message;
  }finally{
    button.disabled = false;
  }
}
function authTab(m){mode=m;$('auth-title').textContent=m==='login'?'Đăng nhập':'Tạo tài khoản';$('auth-submit').textContent=m==='login'?'Đăng nhập':'Đăng ký';$('login-tab').classList.toggle('selected',m==='login');$('signup-tab').classList.toggle('selected',m==='signup');$('auth-message').textContent=''}
async function refresh(){
  if(!db)return;

  let r=await db.auth.getUser();
  user=r.data.user;
  admin=false;

  if(user){
    let a=await db
      .from('admin_users')
      .select('user_id')
      .eq('user_id',user.id)
      .maybeSingle();

    admin=!!a.data&&!a.error;
  }

  $('open-auth').textContent=
    user?(admin?'Quản trị':'Tài khoản'):'Đăng nhập';

  await loadFavorites();
  updateProfileUI();
}

function updateProfileUI(){
  if(!$('profile-name'))return;

  const avatar=$('profile-avatar');
  const placeholder=$('profile-avatar-placeholder');

  if(user){
    $('profile-name').textContent=
      user.user_metadata?.full_name||
      user.email?.split('@')[0]||
      'Độc giả DI SẢN VIỆT';

    $('profile-email').textContent=user.email||'';
    $('profile-message').textContent='';

    const url=user.user_metadata?.avatar_url;

    if(avatar && url){
      avatar.src=url;
      avatar.hidden=false;
      if(placeholder)placeholder.hidden=true;
    }else{
      if(avatar){
        avatar.removeAttribute('src');
        avatar.hidden=true;
      }
      if(placeholder)placeholder.hidden=false;
    }
  }else{
    $('profile-name').textContent='Độc giả DI SẢN VIỆT';
    $('profile-email').textContent=
      'Đăng nhập để xem thông tin tài khoản';
    $('profile-message').textContent=
      'Bé hãy đăng nhập để sử dụng các tính năng cá nhân nhé.';

    if(avatar){
      avatar.removeAttribute('src');
      avatar.hidden=true;
    }
    if(placeholder)placeholder.hidden=false;
  }

 $('stat-favorite').textContent=favorites.length;
}


async function submitAuth(e){e.preventDefault();if(!db){$('auth-message').textContent='Chưa cấu hình Supabase trong config.js.';return}let email=$('auth-email').value.trim(),password=$('auth-password').value;try{let r=mode==='login'?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({email,password});if(r.error)throw r.error;if(mode==='signup'){$('auth-message').textContent='Đã gửi yêu cầu đăng ký. Kiểm tra email nếu cần xác nhận.';return}await refresh();modal('auth-modal',false);if(admin)await openAdmin();else toast('Đăng nhập thành công.')}catch(e){$('auth-message').textContent=e.message||'Không thể đăng nhập.'}}
async function openAdmin(){await refresh();if(!user){modal('auth-modal',true);$('auth-message').textContent='Đăng nhập tài khoản quản trị trước nhé.';return}if(!admin){toast('Tài khoản này chưa được cấp quyền quản trị.',true);return}$('admin-user').textContent=user.email;modal('admin-modal',true);await adminList()}
function tab(name){
  document.querySelectorAll('.admin-tab').forEach(b=>{
    b.classList.toggle('selected',b.dataset.tab===name);
  });

  $('admin-list').hidden=name!=='list';
  $('admin-editor').hidden=name!=='editor';
  $('admin-map').hidden=name!=='map';
  $('admin-settings').hidden=name!=='settings';

  if(name==='map'){
    renderAdminMapStories();

    requestAnimationFrame(()=>{
      requestAnimationFrame(()=>{
        initAdminMapPicker();
      });
    });
  }

  if(name==='settings'){
    loadHomeCoverSettings();
  }
}
function updateAdminStats(data){
  const total=data.length;
  const published=data.filter(s=>s.is_published).length;
  const drafts=total-published;
  const categories=new Set(
    data.map(s=>s.category).filter(Boolean)
  ).size;

  if($('admin-total'))
    $('admin-total').textContent=total;

  if($('admin-published'))
    $('admin-published').textContent=published;

  if($('admin-drafts'))
    $('admin-drafts').textContent=drafts;

  if($('admin-categories'))
    $('admin-categories').textContent=categories;
}

async function adminList(){
  let r=await db
    .from('stories')
    .select('*')
    .order('created_at',{ascending:false});

  if(r.error){
    toast(r.error.message,true);
    return;
  }

  stories=r.data||[];

  updateAdminStats(stories);
  render();

  $('admin-stories').innerHTML=stories.length
    ?stories.map(s=>`
      <div class="admin-row">
        <div>
          <b>${esc(s.title)}</b>
          <small>
            ${esc(s.category)} ·
            ${s.is_published?'Đã xuất bản':'Bản nháp'}
            ${s.is_featured?' · Nổi bật':''}
          </small>
        </div>
        <div>
          <button data-edit="${s.id}">Sửa</button>
          <button data-publish="${s.id}">
            ${s.is_published?'Gỡ xuất bản':'Xuất bản'}
          </button>
          <button class="danger" data-delete="${s.id}">
            Xóa
          </button>
        </div>
      </div>
    `).join('')
    :empty();
}
function renderAdminMapStories(){
  const select=$('map-story-select');
  if(!select)return;

  const oldValue=select.value;

  const published=stories.filter(s=>s.is_published);

  select.innerHTML=
    '<option value="">-- Chọn truyện --</option>'+
    published.map(s=>
      `<option value="${esc(s.id)}">${esc(s.title)}</option>`
    ).join('');

  if(published.some(s=>String(s.id)===oldValue)){
    select.value=oldValue;
  }
}
  /* ===== BAN DO CHON VI TRI QUAN TRI ===== */

let adminPickerMap = null;
let adminPickerMarker = null;
let selectedMapPoint = null;
let adminRegionListenerAdded = false;

function showAdminPickerCoordinates(lat, lng) {
  const box = $('map-picker-coordinates');

  if (box) {
    box.textContent =
      `Vĩ độ: ${lat.toFixed(6)} | Kinh độ: ${lng.toFixed(6)}`;
  }
}

function setAdminPickerPoint(lat, lng) {
  const regionKey = $('map-story-region')?.value;
  const region = folkRegions[regionKey];

  if (!region) {
    toast('Em hãy chọn khu vực trước nhé.', true);
    return;
  }

  const [minLat, maxLat, minLng, maxLng] = region.bounds;

  if (
    lat < minLat || lat > maxLat ||
    lng < minLng || lng > maxLng
  ) {
    toast('Vị trí này nằm ngoài khu vực đã chọn.', true);
    return;
  }

  selectedMapPoint = { lat, lng };

  if (!adminPickerMarker) {
    adminPickerMarker = L.marker([lat, lng], {
      draggable: true
    }).addTo(adminPickerMap);

    adminPickerMarker.on('dragend', function () {
      const point = adminPickerMarker.getLatLng();

      const [a, b, c, d] =
        folkRegions[$('map-story-region').value].bounds;

      if (
        point.lat < a || point.lat > b ||
        point.lng < c || point.lng > d
      ) {
        adminPickerMarker.setLatLng([
          selectedMapPoint.lat,
          selectedMapPoint.lng
        ]);

        toast('Ghim phải nằm trong khu vực đã chọn.', true);
        return;
      }

      selectedMapPoint = {
        lat: point.lat,
        lng: point.lng
      };

      showAdminPickerCoordinates(point.lat, point.lng);
    });
  } else {
    adminPickerMarker.setLatLng([lat, lng]);
  }

  showAdminPickerCoordinates(lat, lng);
}

function initAdminMapPicker() {
  const el = $('admin-map-picker');

  if (!el || !window.L) return;

  if (!adminPickerMap) {
    adminPickerMap = L.map(el).setView([10.0, 106.2], 8);

    L.tileLayer(
      'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
      {
        attribution:
          '&copy; OpenStreetMap contributors &copy; CARTO',
        maxZoom: 20
      }
    ).addTo(adminPickerMap);

    adminPickerMap.on('click', function (e) {
      setAdminPickerPoint(e.latlng.lat, e.latlng.lng);
    });
  }

  requestAnimationFrame(() => {
    adminPickerMap.invalidateSize();

    const regionKey = $('map-story-region')?.value;
    const region = folkRegions[regionKey];

    if (region) {
      const [minLat, maxLat, minLng, maxLng] = region.bounds;

      adminPickerMap.fitBounds(
        [[minLat, minLng], [maxLat, maxLng]],
        { padding: [20, 20] }
      );
    }
  });

  if (!adminRegionListenerAdded) {
    $('map-story-region')?.addEventListener('change', function () {
      const region = folkRegions[this.value];

      selectedMapPoint = null;

      if (adminPickerMarker) {
        adminPickerMap.removeLayer(adminPickerMarker);
        adminPickerMarker = null;
      }

      if ($('map-picker-coordinates')) {
        $('map-picker-coordinates').textContent =
          'Chưa chọn vị trí.';
      }

      if (region) {
        const [minLat, maxLat, minLng, maxLng] = region.bounds;

        adminPickerMap.fitBounds(
          [[minLat, minLng], [maxLat, maxLng]],
          { padding: [20, 20] }
        );
      }
    });

    adminRegionListenerAdded = true;
  }
}
  console.log(
  '[VietTales] folkRegions khả dụng:',
  typeof folkRegions
);
 async function addStoryToMap(e) {
  e.preventDefault();

  const message = $('map-story-message');
  const form = $('map-story-form');

  const id = $('map-story-select').value;
  const region = $('map-story-region').value;
  const place = $('map-story-place').value.trim();
  const ward = $('map-story-ward').value.trim();
  const address = $('map-story-address').value.trim();

  if (!db || !admin || !user) {
    message.textContent = 'Vui lòng đăng nhập tài khoản quản trị.';
    return;
  }

  const story = stories.find(s => String(s.id) === String(id));

  if (!story || !story.is_published) {
    message.textContent = 'Vui lòng chọn một truyện đã xuất bản.';
    return;
  }

  const regionInfo = folkRegions[region];

  if (!regionInfo) {
    message.textContent = 'Vui lòng chọn khu vực.';
    return;
  }

const button = $('save-map-location');

  if (button) button.disabled = true;

  try {
  let lat = null;
let lng = null;
let mapMode = 'illustrative';

// Ưu tiên tọa độ do người quản trị đặt ghim.
if (selectedMapPoint) {
  lat = selectedMapPoint.lat;
  lng = selectedMapPoint.lng;
  mapMode = 'real';
}

// Nếu chưa đặt ghim thì mới thử tìm tọa độ theo địa danh.
if (!selectedMapPoint && (place || ward || address)) {
  message.textContent = 'Đang xác minh địa điểm...';

  const regionNames = {
    'tra-vinh': 'Trà Vinh',
    'ben-tre': 'Bến Tre',
    'vinh-long': 'Vĩnh Long'
  };

  const query = [
    place,
    ward,
    address,
    regionNames[region],
    'Vietnam'
  ].filter(Boolean).join(', ');

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      limit: '5',
      countrycodes: 'vn',
      q: query
    });

    const response = await fetch(
      'https://nominatim.openstreetmap.org/search?' +
      params.toString(),
      {
        headers: { Accept: 'application/json' }
      }
    );

    if (response.ok) {
      const results = await response.json();

      const [minLat, maxLat, minLng, maxLng] =
        regionInfo.bounds;

      const valid = results.find(item => {
        const a = Number(item.lat);
        const b = Number(item.lon);

        return (
          Number.isFinite(a) &&
          Number.isFinite(b) &&
          a >= minLat && a <= maxLat &&
          b >= minLng && b <= maxLng
        );
      });

      if (valid) {
        lat = Number(valid.lat);
        lng = Number(valid.lon);
        mapMode = 'real';
      }
    }
  } catch (err) {
    console.warn('Không tìm được tọa độ thật:', err);
  }
}




    // Không có tọa độ thật thì dùng vị trí minh họa.
    if (mapMode === 'illustrative') {
      message.textContent =
        'Chưa có tọa độ thực tế. Đang tạo vị trí minh họa...';
    } else {
      message.textContent = 'Đã xác minh vị trí, đang lưu...';
    }

    const { error } = await db
      .from('stories')
      .update({
        region: region,
        map_mode: mapMode,
        place_name: place || null,
        ward: ward || null,
        street: address || null,
        latitude: lat,
        longitude: lng
      })
      .eq('id', story.id)
      .eq('is_published', true);

    if (error) throw error;

form.reset();

selectedMapPoint = null;

if (adminPickerMarker) {
  adminPickerMap.removeLayer(adminPickerMarker);
  adminPickerMarker = null;
}

if ($('map-picker-coordinates')) {
  $('map-picker-coordinates').textContent =
    'Chưa chọn vị trí.';
}

    await adminList();
    renderAdminMapStories();

    if (folkMap) {
      renderFolkMapMarkers();
    }

    message.textContent = mapMode === 'real'
      ? 'Đã thêm truyện với tọa độ thực tế!'
      : 'Đã thêm truyện với vị trí minh họa trong khu vực!';

    toast('Đã cập nhật địa điểm truyện.');

  } catch (err) {
    console.error('Lỗi thêm truyện vào bản đồ:', err);

    message.textContent =
      err.message || 'Không thể thêm truyện vào bản đồ.';
  } finally {
    if (button) button.disabled = false;
  }
}
function reset(){
  $('story-form').reset();
  $('story-id').value='';
 if ($('story-video')) $('story-video').value = '';
  imagePath=null;
  audioPath=null;
  audioFile=null;
     videoPath=null;
  videoFile=null;
  storyHtml='';
  storyTextSnapshot='';
  $('editor-title').textContent='Thêm truyện mới';
  $('story-message').textContent='';
  $('docx').value='';
  $('story-image').value='';
  $('story-audio').value='';
}

async function edit(id){
  let s=stories.find(x=>x.id===id);
  if(!s)return;

  reset();

  $('story-id').value=s.id;
  $('story-name').value=s.title;
  $('story-category').value=s.category;
  $('story-summary').value=s.summary||'';

  $('story-region').value=s.region||'';
  $('story-map-mode').value=s.map_mode||'none';
  $('story-place-name').value=s.place_name||'';
  $('story-ward').value=s.ward||'';
  $('story-street').value=s.street||'';
  $('story-latitude').value=s.latitude??'';
  $('story-longitude').value=s.longitude??'';

  let doc=new DOMParser().parseFromString(
    s.content||'','text/html'
  );

  let text=doc.body.textContent.trim();

  if(s.content&&/<(p|h[1-6]|img|ul|ol|table|blockquote)\b/i.test(s.content)){
    storyHtml=s.content;
    storyTextSnapshot=text;
    $('story-text').value=text;
  }else{
    storyHtml='';
    storyTextSnapshot='';
    $('story-text').value=s.content||'';
  }

  $('featured').checked=s.is_featured;
  $('published').checked=s.is_published;

  imagePath=s.image_path;
  audioPath=s.audio_path||null;
  videoPath=s.video_path||null;

  // Tải câu hỏi cũ
  try{
    const {data: quizzes,error} = await db
      .from('story_quizzes')
      .select('*')
      .eq('story_id',s.id)
      .order('question_order');
console.log('[QUIZ] Story ID:', storyId);
console.log('[QUIZ] Dữ liệu:', quizzes, 'Lỗi:', error);
    if(error)throw error;

    if(quizzes && quizzes.length){
      const quizIds=quizzes.map(q=>q.id);

      const {data: answers,error: answerError} = await db
        .from('story_quiz_answers')
        .select('*')
        .in('quiz_id',quizIds);

      if(answerError)throw answerError;

      const answerMap=new Map(
        (answers||[]).map(a=>[a.quiz_id,a])
      );

      const blocks=document.querySelectorAll(
        '#quiz-questions-editor .quiz-question'
      );

      quizzes.forEach(q=>{
        const block=blocks[q.question_order-1];
        if(!block)return;

        const answer=answerMap.get(q.id);

        block.querySelector('.quiz-question-text').value=q.question||'';
        block.querySelector('.quiz-option-a').value=q.option_a||'';
        block.querySelector('.quiz-option-b').value=q.option_b||'';
        block.querySelector('.quiz-option-c').value=q.option_c||'';
        block.querySelector('.quiz-option-d').value=q.option_d||'';
        block.querySelector('.quiz-correct').value=answer?.correct_option||'';
        block.querySelector('.quiz-explanation').value=answer?.explanation||'';
      });
    }
  }catch(err){
    console.error('Lỗi tải câu hỏi:',err);
    toast('Không tải được câu hỏi: '+err.message,true);
  }

  $('editor-title').textContent='Chỉnh sửa truyện';
  tab('editor');
}

 function getQuizFormData(){
  const blocks = document.querySelectorAll(
    '#quiz-questions-editor .quiz-question'
  );

  if(blocks.length !== 5){
    throw Error('Cần có đúng 5 câu hỏi.');
  }

  const questions = [...blocks].map((block,index)=>({
    question:block.querySelector('.quiz-question-text').value.trim(),
    option_a:block.querySelector('.quiz-option-a').value.trim(),
    option_b:block.querySelector('.quiz-option-b').value.trim(),
    option_c:block.querySelector('.quiz-option-c').value.trim(),
    option_d:block.querySelector('.quiz-option-d').value.trim(),
    correct_option:block.querySelector('.quiz-correct').value,
    explanation:block.querySelector('.quiz-explanation').value.trim(),
    question_order:index+1
  }));

  const hasQuiz = questions.some(q =>
    q.question ||
    q.option_a ||
    q.option_b ||
    q.option_c ||
    q.option_d ||
    q.correct_option ||
    q.explanation
  );

  if(!hasQuiz)return [];

  for(let i=0;i<questions.length;i++){
    const q=questions[i];

    if(
      !q.question ||
      !q.option_a ||
      !q.option_b ||
      !q.option_c ||
      !q.option_d ||
      !q.correct_option ||
      !q.explanation
    ){
      throw Error(`Vui lòng hoàn thành đầy đủ Câu ${i+1}.`);
    }
  }

  const normalized=questions.map(q =>
    q.question.toLowerCase().replace(/\s+/g,' ')
  );

  if(new Set(normalized).size!==5){
    throw Error('5 câu hỏi không được trùng nội dung.');
  }

  return questions;
}
  
function parseBulkQuiz(){
  const input = $('quiz-bulk-text');
  const message = $('quiz-bulk-message');

  const text = input.value.trim();

  if(!text){
    message.textContent = 'Vui lòng dán nội dung câu hỏi.';
    return;
  }

  const starts = [...text.matchAll(
    /(?:^|\n)\s*Câu\s*(\d+)\s*[:.)-]\s*/gi
  )];

  if(starts.length !== 5){
    message.textContent = 'Cần có đúng 5 câu hỏi. Hiện tìm thấy: ' + starts.length;
    return;
  }

  const parts = starts.map((match,index)=>{
    const start = match.index + match[0].length;
    const end = index < starts.length - 1
      ? starts[index + 1].index
      : text.length;

    return text.slice(start,end).trim();
  });

  const questions = [];

  for(let i=0;i<parts.length;i++){
    const part = parts[i];

    const optionPositions = [...part.matchAll(
      /(?:^|\n)\s*([ABCD])\s*[.)]\s*/gi
    )];

    if(optionPositions.length !== 4){
      message.textContent = `Câu ${i+1}: Cần có đủ 4 đáp án A, B, C, D.`;
      return;
    }

    const question = part
      .slice(0,optionPositions[0].index)
      .trim();

    const options = {};

    for(let j=0;j<optionPositions.length;j++){
      const match = optionPositions[j];
      const start = match.index + match[0].length;
      const end = j < 3
        ? optionPositions[j+1].index
        : part.length;

      const value = part.slice(start,end).trim();

      const letter = match[1].toUpperCase();

      if(letter in options){
        message.textContent = `Câu ${i+1}: Bị trùng đáp án ${letter}.`;
        return;
      }

      options[letter] = value;
    }

    const remaining = part.slice(
      optionPositions[3].index + optionPositions[3][0].length
    );

    const answerMatch = remaining.match(
      /(?:^|\n)\s*(?:Đáp án đúng|Đáp án)\s*:\s*([ABCD])\b/i
    );

    const explanationMatch = remaining.match(
      /(?:^|\n)\s*Giải thích\s*:\s*([\s\S]*)/i
    );

    if(!question || !answerMatch || !explanationMatch){
      message.textContent = `Câu ${i+1}: Thiếu câu hỏi, đáp án đúng hoặc giải thích.`;
      return;
    }

    const correct = answerMatch[1].toUpperCase();
    const explanation = explanationMatch[1].trim();

    if(
      !options.A ||
      !options.B ||
      !options.C ||
      !options.D ||
      !explanation
    ){
      message.textContent = `Câu ${i+1}: Có nội dung bị bỏ trống.`;
      return;
    }

    questions.push({
      question,
      option_a: options.A,
      option_b: options.B,
      option_c: options.C,
      option_d: options.D,
      correct_option: correct,
      explanation
    });
  }

  const normalized = questions.map(q =>
    q.question.toLowerCase().replace(/\s+/g,' ')
  );

  if(new Set(normalized).size !== 5){
    message.textContent = 'Có câu hỏi bị trùng nội dung.';
    return;
  }

  const blocks = document.querySelectorAll(
    '#quiz-questions-editor .quiz-question'
  );

  if(blocks.length !== 5){
    message.textContent = 'Không tìm thấy đủ 5 khung câu hỏi.';
    return;
  }

  questions.forEach((q,index)=>{
    const block = blocks[index];

    block.querySelector('.quiz-question-text').value = q.question;
    block.querySelector('.quiz-option-a').value = q.option_a;
    block.querySelector('.quiz-option-b').value = q.option_b;
    block.querySelector('.quiz-option-c').value = q.option_c;
    block.querySelector('.quiz-option-d').value = q.option_d;
    block.querySelector('.quiz-correct').value = q.correct_option;
    block.querySelector('.quiz-explanation').value = q.explanation;
  });

  message.textContent = '✓ Đã phân tích thành công 5 câu hỏi! Em có thể kiểm tra bên dưới.';
}

document.addEventListener('click',function(e){
  if(e.target.closest('#quiz-bulk-parse')){
    parseBulkQuiz();
  }
});

async function save(e){
  e.preventDefault();

  if(!db||!admin||!user)return;

  let id=$('story-id').value;
  let quizQuestions;

try{
  quizQuestions=getQuizFormData();
}catch(err){
  $('story-message').textContent=err.message;
  return;
}
  let text=$('story-text').value.trim();

  if(!storyHtml&&!text){
    $('story-message').textContent='Vui lòng nhập nội dung truyện.';
    return;
  }

  if(storyHtml&&text!==storyTextSnapshot){
    $('story-message').textContent='Nội dung đã thay đổi. Em hãy chỉnh sửa trong file Word rồi tải lại để giữ ảnh minh họa.';
    return;
  }

  let p={
    title:$('story-name').value.trim(),
    category:$('story-category').value,
    summary:$('story-summary').value.trim(),
    
    region:$('story-region').value,
    map_mode:$('story-map-mode').value,
    place_name:$('story-place-name').value.trim(),
    ward:$('story-ward').value.trim(),
    street:$('story-street').value.trim(),
    latitude:$('story-latitude').value.trim()===''
      ?null:Number($('story-latitude').value),
    longitude:$('story-longitude').value.trim()===''
      ?null:Number($('story-longitude').value),

    content:storyHtml||text,
    is_featured:$('featured').checked,
    is_published:$('published').checked,
    author_name:user.email||''
  };

  if(!p.title){
    $('story-message').textContent='Vui lòng nhập tên truyện.';
    return;
  }

  try{
    // 1. Ảnh bìa
    let file=$('story-image').files[0];

    if(file){
      if(file.size>5*1024*1024){
        throw Error('Ảnh bìa cần nhỏ hơn 5 MB.');
      }

      let ext=file.name.split('.').pop().toLowerCase();
      let path=`${user.id}/${crypto.randomUUID()}.${ext}`;

      let up=await db.storage
        .from('story-images')
        .upload(path,file,{
          contentType:file.type
        });

      if(up.error)throw up.error;

      p.image_path=path;
      p.image_url=db.storage
        .from('story-images')
        .getPublicUrl(path).data.publicUrl;
    }else if(id){
      let old=stories.find(s=>String(s.id)===String(id));
      p.image_path=old?.image_path||null;
      p.image_url=old?.image_url||null;
    }

    // 2. Âm thanh
    let audio=audioFile;

    if(audio){
      if(!audio.name.toLowerCase().endsWith('.mp3')){
        throw Error('Vui lòng chọn file MP3.');
      }

      if(audio.size>20*1024*1024){
        throw Error('File nghe truyện cần nhỏ hơn 20 MB.');
      }

      let path=`${user.id}/${crypto.randomUUID()}.mp3`;

      $('story-message').textContent='Đang tải âm thanh lên...';

      let up=await db.storage
        .from('story-audio')
        .upload(path,audio,{
          contentType:'audio/mpeg'
        });

      if(up.error)throw up.error;

      p.audio_path=path;
    }else if(id){
      let old=stories.find(s=>String(s.id)===String(id));
      p.audio_path=old?.audio_path||null;
    }

   
    // 3. Video
    const selectedVideo = $('story-video')?.files?.[0] || videoFile;

    if (selectedVideo) {
      if (!selectedVideo.name.toLowerCase().endsWith('.mp4')) {
        throw Error('Vui lòng chọn video MP4.');
      }

      if (selectedVideo.size > 50 * 1024 * 1024) {
        throw Error('Video cần nhỏ hơn 50 MB.');
      }

      const videoPath = `${user.id}/${crypto.randomUUID()}.mp4`;

      $('story-message').textContent = 'Đang tải video lên...';

      console.log('BẮT ĐẦU TẢI VIDEO:', selectedVideo.name, selectedVideo.size);

      const videoUpload = await db.storage
        .from('story-videos')
        .upload(videoPath, selectedVideo, {
          contentType: 'video/mp4',
          upsert: false
        });

      if (videoUpload.error) {
        console.error('LỖI UPLOAD VIDEO:', videoUpload.error);
        throw videoUpload.error;
      }

      console.log('TẢI VIDEO THÀNH CÔNG:', videoPath);
      p.video_path = videoPath;

      $('story-message').textContent = 'Video đã tải lên, đang lưu truyện...';
    } else if (id) {
      const old = stories.find(s => String(s.id) === String(id));
      p.video_path = old?.video_path || null;
    } else {
      p.video_path = null;
    }

    // 4. Lưu truyện
       // 4. Lưu truyện và lấy ID
    let r = id
      ? await db.from('stories')
          .update(p)
          .eq('id', id)
          .select('id')
          .single()
      : await db.from('stories')
          .insert(p)
          .select('id')
          .single();

    if(r.error) throw r.error;

    const storyId = r.data.id;

    // 5. Lưu 5 câu hỏi và đáp án
    if(quizQuestions.length > 0){

      const quizData = quizQuestions.map(q => ({
        story_id: storyId,
        question_order: q.question_order,
        question: q.question,
        option_a: q.option_a,
        option_b: q.option_b,
        option_c: q.option_c,
        option_d: q.option_d
      }));

      const quizResult = await db
        .from('story_quizzes')
        .upsert(quizData, {
          onConflict: 'story_id,question_order'
        })
        .select('id,question_order');

      if(quizResult.error) throw quizResult.error;

      const answerData = quizResult.data.map(q => {
        const question = quizQuestions.find(
          item => item.question_order === q.question_order
        );

        return {
          quiz_id: q.id,
          correct_option: question.correct_option,
          explanation: question.explanation
        };
      });

      const answerResult = await db
        .from('story_quiz_answers')
        .upsert(answerData, {
          onConflict: 'quiz_id'
        });

      if(answerResult.error) throw answerResult.error;

    }else{
      // Nếu xóa toàn bộ câu hỏi thì xóa câu hỏi cũ
      const deleteResult = await db
        .from('story_quizzes')
        .delete()
        .eq('story_id', storyId);

      if(deleteResult.error) throw deleteResult.error;
    }

    toast(id ? 'Đã cập nhật truyện.' : 'Đã thêm truyện.');
    reset();
    tab('list');
    await adminList();
      }catch(err){
    console.error('LỖI LƯU TRUYỆN:',err);

    $('story-message').textContent =
      err.message || 'Không lưu được truyện.';
  }
}



function initTheme(){
  const btn=$('theme-toggle');
  if(!btn)return;

  let saved='light';

  try{
    saved=localStorage.getItem('vietTalesTheme')||'light';
  }catch(e){}

  function applyTheme(theme){
    document.body.dataset.theme=theme;

    btn.textContent=theme==='dark'
      ?'☀️ Chế độ sáng'
      :'🌙 Chế độ tối';

    try{
      localStorage.setItem('vietTalesTheme',theme);
    }catch(e){}
  }

  applyTheme(saved);

  btn.addEventListener('click',()=>{
    const next=
      document.body.dataset.theme==='dark'
        ?'light'
        :'dark';

    applyTheme(next);
  });
}


async function loadStoryQuiz(storyId){
  const box = $('reader-quiz');
  const list = $('reader-quiz-list');
  const message = $('reader-quiz-message');
  const submit = $('reader-quiz-submit');
  const resultBox = $('reader-quiz-result');

  box.hidden = true;
  list.innerHTML = '';
  message.textContent = '';
  resultBox.innerHTML = '';
  resultBox.hidden = true;

  submit.hidden = false;
  submit.disabled = false;
  submit.textContent = 'Trả lời';

  const {data: quizzes,error} = await db
    .from('story_quizzes')
    .select('id,question_order,question,option_a,option_b,option_c,option_d')
    .eq('story_id',storyId)
    .order('question_order');

  if(error){
    console.error(error);
    box.hidden = false;
    message.textContent = 'Không thể tải câu hỏi.';
    submit.hidden = true;
    return;
  }

  if(!quizzes || quizzes.length === 0){
    return;
  }

  if(quizzes.length !== 5){
    box.hidden = false;
    message.textContent = 'Bộ câu hỏi chưa đầy đủ.';
    submit.hidden = true;
    return;
  }

  box.hidden = false;

  let currentIndex = 0;
  let score = 0;
  let hearts = 2;
  let hasAnswered = false;
  let gameOver = false;

  // Âm thanh đúng và sai

function playQuizSound(type){
  try{
    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if(!AudioContext)return;

    const audio = new AudioContext();

    const playNote = (frequency, start, duration)=>{
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(
        frequency, start
      );

      oscillator.connect(gain);
      gain.connect(audio.destination);

      gain.gain.setValueAtTime(0.001,start);
      gain.gain.linearRampToValueAtTime(
        0.16,start+0.025
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,start+duration
      );

      oscillator.start(start);
      oscillator.stop(start+duration);
    };

    if(type === 'victory'){
      const notes = [
        [523,0],
        [659,0.15],
        [784,0.30],
        [1047,0.48],
        [784,0.68],
        [1047,0.88],
        [1318,1.08]
      ];

      audio.resume().then(()=>{
        const now = audio.currentTime;

        notes.forEach(note=>{
          playNote(note[0],now+note[1],0.35);
        });

        setTimeout(()=>{
          audio.close();
        },2200);
      });

      return;
    }

    if(type === 'correct'){
      playNote(660,audio.currentTime,0.35);
      playNote(880,audio.currentTime+0.12,0.35);
    }else{
      playNote(300,audio.currentTime,0.35);
      playNote(190,audio.currentTime+0.16,0.35);
    }

    setTimeout(()=>{
      audio.close();
    },1000);

  }catch(error){
    console.warn('Không phát được âm thanh:',error);
  }
}


  // Hiển thị trái tim
  function updateHearts(){
    const heart = document.getElementById('quiz-hearts');

    if(heart){
      heart.textContent =
        '❤️'.repeat(hearts) + '🖤'.repeat(2-hearts);
    }
  }

// Hiệu ứng pháo giấy chiến thắng
function launchQuizConfetti(){

  // Xóa hiệu ứng cũ nếu có
  document.querySelector('.quiz-confetti')?.remove();

  const container = document.createElement('div');
  container.className = 'quiz-confetti';

  const colors = [
    '#e85d75',
    '#f6bd60',
    '#70c1b3',
    '#9381ff',
    '#ff8c42',
    '#55a8e8',
    '#f284b6'
  ];

  for(let i = 0; i < 100; i++){

    const piece = document.createElement('span');

    piece.className = 'quiz-confetti-piece';

    const side = i % 2 === 0 ? 1 : -1;

    piece.style.left = side === 1 ? '3%' : '97%';
    piece.style.bottom = '10vh';

    piece.style.background =
      colors[Math.floor(Math.random() * colors.length)];

    piece.style.setProperty(
      '--burst-x',
      `${side * (80 + Math.random() * 350)}px`
    );

    piece.style.setProperty(
      '--burst-y',
      `${-150 - Math.random() * 350}px`
    );

    piece.style.setProperty(
      '--fall-x',
      `${(Math.random() - 0.5) * 350}px`
    );

    piece.style.setProperty(
      '--spin',
      `${Math.random() * 1200 + 360}deg`
    );

    piece.style.animationDuration =
      `${3.2 + Math.random() * 1.8}s`;

    piece.style.animationDelay =
      `${Math.random() * 0.5}s`;

    if(Math.random() > 0.5){
      piece.style.borderRadius = '50%';
    }

    container.appendChild(piece);
  }

document.body.appendChild(container);

setTimeout(()=>{
  container.remove();
}, 6500);

}

// Đưa hàm kiểm tra ra window
window.testQuizConfetti = launchQuizConfetti;
window.testQuizSound = playQuizSound;

  // Màn hình kết quả
  function showResult(lost = false){
    list.innerHTML = '';
    submit.hidden = true;
    resultBox.hidden = false;
    resultBox.innerHTML = '';

    const heading = document.createElement('h3');
    heading.textContent = lost
      ? '💔 Thử thách kết thúc!'
      : '🎉 Hoàn thành thử thách!';

    const total = document.createElement('h2');
    total.textContent = `${score}/5 câu đúng`;

    const heartResult = document.createElement('p');
    heartResult.textContent =
      'Trái tim còn lại: ' +
      '❤️'.repeat(hearts) +
      '🖤'.repeat(2-hearts);

    const comment = document.createElement('p');

    if(lost){
      comment.textContent =
        'Bạn đã dùng hết cơ hội. Hãy thử lại để chinh phục câu chuyện nhé!';
    }else if(score === 5){
      comment.textContent =
        'Xuất sắc! Bạn đã nắm rất tốt nội dung câu chuyện.';
    }else if(score >= 3){
      comment.textContent =
        'Khá tốt! Hãy tiếp tục khám phá kho tàng truyện nhé!';
    }else{
      comment.textContent =
        'Cố gắng nhé! Em có thể đọc lại câu chuyện để ghi nhớ hơn.';
    }

    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'button primary';
    replay.textContent = '↻ Chơi lại';

    replay.onclick = ()=>{
      loadStoryQuiz(storyId);
    };

    resultBox.appendChild(heading);
    resultBox.appendChild(total);
    resultBox.appendChild(heartResult);
    resultBox.appendChild(comment);
  resultBox.appendChild(replay);

// Chỉ bắn pháo giấy khi hoàn thành thử thách
if(!lost){
  playQuizSound('victory');

  requestAnimationFrame(()=>{
    launchQuizConfetti();
  });
}

gameOver = true;
  }

  // Hiển thị câu hỏi
  function showQuestion(){
    const q = quizzes[currentIndex];

    list.innerHTML = '';
    message.textContent = '';

    const status = document.createElement('div');
    status.className = 'quiz-game-status';

    const progress = document.createElement('p');
    progress.className = 'reader-quiz-progress';
    progress.textContent = `CÂU HỎI ${currentIndex+1}/5`;

    const heartBox = document.createElement('p');
    heartBox.id = 'quiz-hearts';
    heartBox.className = 'quiz-hearts';

    status.appendChild(progress);
    status.appendChild(heartBox);
    list.appendChild(status);

    updateHearts();

    const title = document.createElement('h4');
    title.textContent = `Câu ${currentIndex+1}. ${q.question}`;
    list.appendChild(title);

  // Tạo 4 khung đáp án riêng biệt
const optionsBox = document.createElement('div');
optionsBox.className = 'quiz-options-grid';

['A','B','C','D'].forEach(option=>{

  const label = document.createElement('label');
  label.className = 'reader-quiz-option';

  const radio = document.createElement('input');
  radio.type = 'radio';
  radio.name = 'current-quiz';
  radio.value = option;

  const letter = document.createElement('span');
  letter.className = 'quiz-option-letter';
  letter.textContent = option;

  const text = document.createElement('span');
  text.className = 'quiz-option-text';
  text.textContent =
    q['option_'+option.toLowerCase()];

  label.appendChild(radio);
  label.appendChild(letter);
  label.appendChild(text);

  optionsBox.appendChild(label);
});

list.appendChild(optionsBox);
    const feedback = document.createElement('div');
    feedback.className = 'reader-quiz-feedback';
    feedback.hidden = true;
    list.appendChild(feedback);

    hasAnswered = false;

    submit.hidden = false;
    submit.disabled = false;
    submit.textContent = 'Trả lời';
  }

  showQuestion();

  submit.onclick = async ()=>{

    if(gameOver)return;

    if(!hasAnswered){

      const selected = list.querySelector(
        'input[name="current-quiz"]:checked'
      );

      if(!selected){
        message.textContent = 'Em hãy chọn một đáp án nhé!';
        return;
      }

      submit.disabled = true;
      message.textContent = 'Đang kiểm tra đáp án...';

      try{
        const {data,error} = await db.rpc(
          'check_story_quiz_answer',
          {
            p_quiz_id: quizzes[currentIndex].id,
            p_selected_option: selected.value
          }
        );

        if(error)throw error;

        const checked = Array.isArray(data)
          ? data[0]
          : data;

        if(!checked){
          throw Error('Không nhận được kết quả.');
        }

        const feedback = list.querySelector(
          '.reader-quiz-feedback'
        );

        feedback.hidden = false;

        if(checked.is_correct){
          score++;
          playQuizSound('correct');

          feedback.className =
            'reader-quiz-feedback quiz-correct';

          feedback.textContent =
            '✓ Chính xác! ' +
            checked.explanation;
        }else{
          hearts--;
          playQuizSound('wrong');

          feedback.className =
            'reader-quiz-feedback quiz-wrong';

          feedback.textContent =
            '✗ Chưa chính xác! Đáp án đúng: ' +
            checked.correct_option + '. ' +
            checked.explanation;
        }

        updateHearts();

        list.querySelectorAll('input').forEach(input=>{
          input.disabled = true;
        });

        hasAnswered = true;
        message.textContent = '';

        // Hết hai trái tim
        if(hearts === 0){
          submit.disabled = false;
          submit.hidden = true;

          setTimeout(()=>{
            showResult(true);
          },1200);

          return;
        }

        submit.disabled = false;

        submit.textContent =
          currentIndex === 4
            ? 'Xem kết quả'
            : 'Câu tiếp theo →';

      }catch(error){
        console.error(error);

        message.textContent =
          'Có lỗi khi kiểm tra. Em hãy thử lại nhé.';

        submit.disabled = false;
      }

    }else{

      if(currentIndex < 4){
        currentIndex++;
        showQuestion();
      }else{
        showResult(false);
      }
    }
  };
}

async function init(){
 
 initTheme();
await load();
await loadHomeCover();
const searchInput=$('search-input');
const searchCategory=$('search-category');
const searchSort=$('search-sort');
const searchRegion=$('search-region');
const clearSearch=$('clear-search');

if(searchInput){
  searchInput.addEventListener('input',renderSearch);
}

if(searchCategory){
  searchCategory.addEventListener('change',renderSearch);
}

if(searchSort){
  searchSort.addEventListener('change',renderSearch);
}

if(searchRegion){
  searchRegion.addEventListener('change',renderSearch);
}

if(clearSearch){
  clearSearch.addEventListener('click',()=>{
    if(searchInput)searchInput.value='';
    if(searchCategory)searchCategory.value='';
    if(searchRegion)searchRegion.value='';
    if(searchSort)searchSort.value='relevance';

    renderSearch();

    if(searchInput)searchInput.focus();
  });
}
document.querySelectorAll('nav a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();history.pushState(null,'','#'+a.dataset.page);page(a.dataset.page)}));window.addEventListener('hashchange',()=>page((location.hash||'#trang-chu').slice(1)));page((location.hash||'#trang-chu').slice(1));$('menu-toggle').onclick=()=>$('nav').classList.toggle('open');$('open-auth').onclick=async()=>{if(user&&admin)await openAdmin();else modal('auth-modal',true)};$('login-tab').onclick=()=>authTab('login');$('signup-tab').onclick=()=>authTab('signup');$('auth-form').onsubmit=submitAuth;$('view-favorites').onclick=()=>{
  if(!user){
    modal('auth-modal',true);
    $('auth-message').textContent=
      'Bạn đăng nhập để xem truyện yêu thích nhé.';
    return;
  }

  $('favorite-stories').scrollIntoView({
    behavior:'smooth',
    block:'start'
  });
};document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>modal(b.dataset.close,false));document.querySelectorAll('.backdrop').forEach(b=>b.onclick=e=>{if(e.target===b)modal(b.id,false)});
document.addEventListener('click',async e=>{
 const mapReadButton = e.target.closest('.folk-popup-read');

if (mapReadButton) {
  e.preventDefault();
  e.stopPropagation();

  const id = String(mapReadButton.dataset.story || '');
  const story = stories.find(s => String(s.id) === id);

  if (!story) {
    toast('Không tìm thấy nội dung truyện.', true);
    return;
  }

  const trigger = document.createElement('div');
  trigger.dataset.story = id;

  document.body.appendChild(trigger);
  trigger.click();
  trigger.remove();

  return;
}
  let fav=e.target.closest('[data-favorite]');
  if(fav){
    e.preventDefault();
    e.stopPropagation();

    if(!user){
      modal('auth-modal',true);
      $('auth-message').textContent=
        'Bé đăng nhập để lưu truyện yêu thích nhé.';
      return;
    }

    let id=String(fav.dataset.favorite);
    let exists=favorites.includes(id);

    fav.disabled=true;

    try{
      if(exists){
        let {error}=await db
          .from('user_favorites')
          .delete()
          .eq('user_id',user.id)
          .eq('story_id',id);

        if(error)throw error;

        favorites=favorites.filter(x=>x!==id);
        toast('Đã bỏ truyện khỏi yêu thích.');
      }else{
        let {error}=await db
          .from('user_favorites')
          .insert({
            user_id:user.id,
            story_id:id
          });

        if(error)throw error;

        favorites.push(id);
        toast('Đã thêm truyện vào yêu thích.');
      }

      render();
      updateProfileUI();
    }catch(err){
      console.error('Lỗi lưu yêu thích:',err);
      toast('Không lưu được yêu thích: '+err.message,true);
    }
    return;
  }

  let c=e.target.closest('[data-story]');

  if(c){
    let s=stories.find(x=>String(x.id)===c.dataset.story);
 
    if(s){$('reader-category').textContent=s.category;
          $('reader-title').textContent=s.title;
          $('reader-meta').textContent=s.author_name||'Kho tàng truyện dân gian địa phương';
          let audioBox=$('reader-audio-box');
let audioPlayer=$('reader-audio');

audioPlayer.pause();
audioPlayer.removeAttribute('src');
audioPlayer.load();

if(s.audio_path){
  audioPlayer.src=db.storage
    .from('story-audio')
    .getPublicUrl(s.audio_path).data.publicUrl;

  audioBox.hidden=false;
}else{
  audioBox.hidden=true;
}
let doc=new DOMParser().parseFromString(
  s.content||'','text/html'
);

let box=$('reader-content');
box.replaceChildren();

let allowed=[
  'P','BR','STRONG','B','EM','I','U',
  'H1','H2','H3','UL','OL','LI',
  'BLOCKQUOTE','IMG','TABLE','THEAD',
  'TBODY','TR','TD','TH'
];

function addSafe(parent,node){
  if(node.nodeType===3){
    parent.appendChild(document.createTextNode(node.textContent));
    return;
  }

  if(node.nodeType!==1)return;

  if(!allowed.includes(node.tagName)){
    node.childNodes.forEach(n=>addSafe(parent,n));
    return;
  }

  let el=document.createElement(node.tagName.toLowerCase());

  if(node.tagName==='IMG'){
    let src=node.getAttribute('src')||'';

  
if (!src.startsWith('https://')) {
  console.error('Đường dẫn ảnh không hợp lệ:', src);
  return;
}

el.onload=()=>console.log('Ảnh hiển thị thành công:',src);
el.onerror=()=>console.error('Ảnh không tải được:',src);
el.src=src;
    el.alt=node.getAttribute('alt')||'';
    el.loading='lazy';
  }

  node.childNodes.forEach(n=>addSafe(el,n));
  parent.appendChild(el);
}

doc.body.childNodes.forEach(n=>addSafe(box,n));

if(!box.childNodes.length){
  box.textContent=s.content||'';
}

if(s.video_path && db){
  const video=document.createElement('video');

  video.controls=true;
  video.preload='metadata';
  video.playsInline=true;
  video.style.width='100%';
  video.style.maxWidth='100%';
  video.style.maxHeight='480px';
  video.style.display='block';
  video.style.margin='24px auto';
  video.style.borderRadius='12px';

  video.src=db.storage
    .from('story-videos')
    .getPublicUrl(s.video_path).data.publicUrl;

  box.appendChild(video);
}

modal('reader-modal',true);
await loadStoryQuiz(s.id);
}
return;
}
let ed=e.target.closest('[data-edit]');
if(ed){
  await edit(ed.dataset.edit);
  return;
}
let pub=e.target.closest('[data-publish]');if(pub){let s=stories.find(x=>x.id===pub.dataset.publish);let r=await db.from('stories').update({is_published:!s.is_published}).eq('id',s.id);if(r.error)toast(r.error.message,true);else await adminList();return}let del=e.target.closest('[data-delete]');if(del){let s=stories.find(x=>x.id===del.dataset.delete);if(s&&confirm(`Xóa truyện “${s.title}”?`)){let r=await db.from('stories').delete().eq('id',s.id);if(r.error)toast(r.error.message,true);else await adminList()} }});$('new-story').onclick=()=>{reset();tab('editor')};$('cancel-edit').onclick=()=>{reset();tab('list')};document.querySelectorAll('.admin-tab').forEach(b=>{
  b.onclick=()=>{
    if(b.dataset.tab==='editor'&&!$('story-id').value){
      reset();
    }

    tab(b.dataset.tab);
  };
});$('story-form').onsubmit=save;
  const mapPlaceInput = $('map-story-place');

if (mapPlaceInput) {
  mapPlaceInput.required = false;
  mapPlaceInput.placeholder =
    'Có thể để trống nếu chỉ biết tỉnh/khu vực';
}
 const mapForm = $('map-story-form');

if (mapForm) {
  mapForm.onsubmit = async e => {
    console.log('[VietTales] Form bản đồ đã gửi.');
    const message = $('map-story-message');

    if (message) {
      message.textContent = 'Đã nhận yêu cầu, đang kiểm tra...';
    }

    try {
      await addStoryToMap(e);
    } catch (err) {
      console.error('[VietTales] Lỗi form bản đồ:', err);

      if (message) {
        message.textContent =
          'Có lỗi: ' + (err.message || String(err));
      }
    }
  };
} else {
  console.error('[VietTales] Không tìm thấy map-story-form.');
}
const audioInput = $('story-audio');
if (audioInput) {
  audioInput.onchange = e => {
    audioFile = e.target.files[0] || null;
  };
}

  const saveMapButton = $('save-map-location');

if (saveMapButton) {
  saveMapButton.onclick = async function(e) {
    await addStoryToMap(e);
  };
}
const videoInput = $('story-video');
if (videoInput) {
  videoInput.onchange = e => {
    videoFile = e.target.files[0] || null;
  };
}
  // ===== SỰ KIỆN ẢNH BÌA TRANG CHỦ =====

const homeCoverInput = $('home-cover-upload');

if (homeCoverInput) {
  homeCoverInput.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;

    const preview = $('home-cover-preview');
    const placeholder = $('home-cover-placeholder');
    const message = $('home-cover-message');

    if (!file.type.startsWith('image/')) {
      message.textContent = 'Vui lòng chọn một file hình ảnh.';
      e.target.value = '';
      return;
    }

    preview.src = URL.createObjectURL(file);
    preview.hidden = false;

    if (placeholder) placeholder.hidden = true;
    if (message) {
      message.textContent = 'Ảnh xem trước. Nhấn Lưu ảnh bìa để cập nhật.';
    }
  };
}

const saveCoverButton = $('save-home-cover');


$('avatar-upload').onchange=async e=>{
    const file=e.target.files[0];

  if(!file)return;

  const message=$('profile-message');

  try{
    if(!db||!user){
      throw Error('Bé hãy đăng nhập trước khi đổi ảnh nhé.');
    }

    const types={
      'image/jpeg':'jpg',
      'image/png':'png',
      'image/webp':'webp',
      'image/gif':'gif'
    };

    if(!types[file.type]){
      throw Error('Bé hãy chọn ảnh JPG, PNG, WEBP hoặc GIF nhé.');
    }

    if(file.size>5*1024*1024){
      throw Error('Ảnh đại diện phải nhỏ hơn 5 MB nhé.');
    }

    message.textContent='Đang tải ảnh lên...';

    const ext=types[file.type];
    const path=`${user.id}/avatar-${crypto.randomUUID()}.${ext}`;

    const upload=await db.storage
      .from('story-images')
      .upload(path,file,{
        contentType:file.type
      });

    if(upload.error)throw upload.error;

    const url=db.storage
      .from('story-images')
      .getPublicUrl(path).data.publicUrl;

    const result=await db.auth.updateUser({
      data:{avatar_url:url}
    });

    if(result.error)throw result.error;

    user=result.data.user||user;
    updateProfileUI();

    message.textContent='Đổi ảnh đại diện thành công! 💗';
  }catch(err){
    console.error('Lỗi đổi ảnh đại diện:',err);
    message.textContent=
      'Không đổi được ảnh: '+err.message;
  }finally{
    e.target.value='';
  }
};

$('docx').onchange=async e=>{
  let f=e.target.files[0];
  if(!f)return;

  storyHtml='';
  storyTextSnapshot='';

  try{
    if(!f.name.toLowerCase().endsWith('.docx')){
      throw Error('Vui lòng chọn file Word .docx.');
    }

    if(!db||!admin||!user){
      throw Error('Vui lòng đăng nhập tài khoản quản trị.');
    }

    $('story-message').textContent='Đang đọc nội dung và tải ảnh lên...';

    let r=await mammoth.convertToHtml(
      {arrayBuffer:await f.arrayBuffer()},
      {
        convertImage:mammoth.images.imgElement(async image=>{
          let types={
            'image/jpeg':'jpg',
            'image/png':'png',
            'image/webp':'webp',
            'image/gif':'gif'
          };

          let ext=types[image.contentType];

          if(!ext){
            throw Error('Ảnh trong Word phải có định dạng JPG, PNG, WEBP hoặc GIF.');
          }

          let base64=await image.read('base64');
          let bytes=Uint8Array.from(
            atob(base64),
            c=>c.charCodeAt(0)
          );

          if(bytes.byteLength>5*1024*1024){
            throw Error('Có ảnh trong Word lớn hơn 5 MB.');
          }

          let path=`${user.id}/word/${crypto.randomUUID()}.${ext}`;

          let up=await db.storage
            .from('story-images')
            .upload(path,bytes,{
              contentType:image.contentType
            });

          if(up.error)throw up.error;

          let url=db.storage
            .from('story-images')
            .getPublicUrl(path).data.publicUrl;

          return {src:url};
        })
      }
    );

    storyHtml=r.value;
    console.log('HTML Word:', r.value);
console.log('Số ảnh đọc được:', (r.value.match(/<img\b/gi)||[]).length);

    let doc=new DOMParser().parseFromString(
      storyHtml,'text/html'
    );

    storyTextSnapshot=doc.body.textContent.trim();
    $('story-text').value=storyTextSnapshot;

    if(!$('story-name').value){
      $('story-name').value=f.name
        .replace(/\.docx$/i,'')
        .replace(/[_-]/g,' ');
    }

    $('story-message').textContent=
      'Đã đọc nội dung Word và tải ảnh minh họa. Hãy kiểm tra trước khi lưu.';
  }catch(err){
    storyHtml='';
    storyTextSnapshot='';
    $('story-message').textContent=
      err.message||'Không đọc được file Word.';
  }
};

$('logout').onclick=async()=>{
  await db.auth.signOut();

  user=null;
  admin=false;
  favorites=[];

  $('open-auth').textContent='Đăng nhập';

  updateProfileUI();
  render();

  modal('admin-modal',false);
  toast('Đã đăng xuất.');
};
}
document.addEventListener('DOMContentLoaded',init);
})();
