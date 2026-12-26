// 보통은 수정할 필요 없음. 커스텀 도메인이나 로컬 테스트일 때만 직접 입력
const CONFIG = {
  owner: '',   // 예: 'myname'
  repo: '',    // 예: 'media-gallery'
  branch: '',  // 비우면 기본 브랜치
  root: null,  // 저장소 안의 갤러리 위치. 예: 'media-gallery' 또는 'docs'
};

const IMAGE = /\.(jpe?g|png|gif|webp|avif|svg)$/i;
const $ = (id) => document.getElementById(id);
const encodePath = (p) => p.split('/').map(encodeURIComponent).join('/');
const folders = new Map(); // 폴더명 -> 파일명 배열

// https://owner.github.io/repo/sub/ 형태의 주소에서 저장소 정보 추출
function detectRepo() {
  const owner = CONFIG.owner || location.hostname.split('.')[0];
  const parts = location.pathname.split('/').slice(0, -1).filter(Boolean).map(decodeURIComponent);
  const isProject = parts.length > 0;
  const repo = CONFIG.repo || (isProject ? parts[0] : `${owner}.github.io`);
  const root = CONFIG.root ?? parts.slice(1).join('/');
  return { owner, repo, root };
}

async function load() {
  const { owner, repo, root } = detectRepo();
  const url = `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(CONFIG.branch || 'HEAD')}?recursive=1`;
  const res = await fetch(url);
  if (res.status === 403 || res.status === 429) throw new Error('GitHub API 요청 한도를 넘었습니다. 잠시 후 다시 시도하세요.');
  if (!res.ok) throw new Error(`저장소를 읽지 못했습니다 (${res.status}). script.js의 CONFIG를 확인하세요.`);

  const { tree } = await res.json();
  const prefix = root ? root + '/' : '';
  for (const { path, type } of tree) {
    if (type !== 'blob' || !path.startsWith(prefix) || !IMAGE.test(path)) continue;
    const [folder, file, ...rest] = path.slice(prefix.length).split('/');
    if (!file || rest.length) continue; // 갤러리 바로 아래 폴더의 이미지만
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push(file);
  }
  for (const files of folders.values()) {
    files.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }
}

function card(href, folder, file, title, subtitle) {
  const a = document.createElement('a');
  a.className = 'card';
  a.href = href;
  const img = document.createElement('img');
  img.src = encodePath(`${folder}/${file}`);
  img.alt = `${folder} ${file}`;
  img.loading = 'lazy';
  const name = document.createElement('strong');
  name.textContent = title;
  const sub = document.createElement('span');
  sub.textContent = subtitle;
  a.append(img, name, sub);
  return a;
}

// 주소의 #폴더명 에 따라 화면 전환 (뒤로 가기 지원)
function render() {
  const folder = decodeURIComponent(location.hash.slice(1));
  const files = folders.get(folder);
  $('back').hidden = !files;
  $('title').textContent = files ? folder : 'Media Gallery';
  $('status').textContent = folders.size ? '' : '표시할 이미지가 없습니다. 하위 폴더에 이미지를 추가하세요.';

  const cards = files
    ? files.map((f) => {
        const c = card(encodePath(`${folder}/${f}`), folder, f, f, '원본 보기');
        c.target = '_blank';
        return c;
      })
    : [...folders].map(([name, list]) =>
        card('#' + encodeURIComponent(name), name, list[0], name, `전체 ${list.length}장 보기`));
  $('grid').classList.toggle('list', Boolean(files));
  $('grid').replaceChildren(...cards);
}

load()
  .then(() => {
    render();
    addEventListener('hashchange', render);
  })
  .catch((err) => { $('status').textContent = err.message; });
