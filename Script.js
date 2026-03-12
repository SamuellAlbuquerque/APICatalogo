let API_BASE_URL = 'https://localhost:7007';
const ROTAS = { categorias: '/Categoria', produtos: '/Produtos' };
let allProdutos = [], allCategorias = [];
let chartPrecos = null, chartCategorias = null;


function doLogin() {
  const user = document.getElementById('loginUser').value;
  const pass = document.getElementById('loginPass').value;
  if (user === 'admin' && pass === 'gestor2026') {
    localStorage.setItem('gestor_logged', '1');
    const page = document.getElementById('loginPage');
    page.style.transition = 'opacity 0.4s ease';
    page.style.opacity = '0';
    setTimeout(() => {
      page.style.display = 'none';
      document.getElementById('appPage').classList.remove('hidden');
      testConnection();
      loadDashboard();
    }, 400);
  } else {
    toast('Usuário ou senha incorretos', 'error');
    document.getElementById('loginPass').value = '';
    document.getElementById('loginPass').focus();
  }
}
function doLogout() {
  localStorage.removeItem('gestor_logged');
  document.getElementById('appPage').classList.add('hidden');
  const page = document.getElementById('loginPage');
  page.style.display = 'flex';
  page.style.opacity = '1';
}
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && document.getElementById('loginPage').style.display !== 'none') doLogin();
});


function updateApiUrl(val) { API_BASE_URL = val.replace(/\/$/, ''); }

async function testConnection() {
  const dot = document.getElementById('statusDot');
  const txt = document.getElementById('statusText');
  dot.className = 'status-dot';
  txt.textContent = 'Verificando...';
  try {
    const r = await fetch(`${API_BASE_URL}${ROTAS.categorias}`, { signal: AbortSignal.timeout(5000) });
    dot.className = r.ok ? 'status-dot online' : 'status-dot offline';
    txt.textContent = r.ok ? 'Conectado' : `Erro ${r.status}`;
  } catch { dot.className = 'status-dot offline'; txt.textContent = 'Offline'; }
}

function toast(msg, type = 'success') {
  const c = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<div class="toast-icon">${type === 'success' ? '✓' : '✕'}</div><div class="toast-text">${msg}</div>`;
  c.appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity 0.3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3000);
}

function fmt(val) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0); }
function getId(obj) { return obj?.produtoId ?? obj?.categoriaId ?? obj?.id; }

function getEstoqueStatus(estoque) {
  if (estoque <= 0) return { badge: 'badge-red', label: 'Sem estoque' };
  if (estoque <= 5) return { badge: 'badge-yellow', label: 'Estoque baixo' };
  return { badge: 'badge-green', label: 'Em estoque' };
}

const catColors = ['#3b82f6','#8b5cf6','#10b981','#f59e0b','#ef4444','#06b6d4','#ec4899','#84cc16'];


function showSection(name, btn) {
  localStorage.setItem('gestor_section', name);
  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById(`section-${name}`).classList.add('active');
  if (btn) btn.classList.add('active');
  document.getElementById('breadcrumbCurrent').textContent =
    { dashboard: 'Dashboard', produtos: 'Produtos', categorias: 'Categorias' }[name];
  document.getElementById('topbarActions').innerHTML = '';
  if (name === 'produtos') loadProdutos();
  else if (name === 'categorias') loadCategorias();
  else loadDashboard();
}


async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...options.headers }, ...options });
  if (!res.ok) throw new Error((await res.text().catch(() => '')) || `Erro ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}


async function loadDashboard() {
  try {
    [allProdutos, allCategorias] = await Promise.all([apiFetch(ROTAS.produtos), apiFetch(ROTAS.categorias)]);
    const totalValor = allProdutos.reduce((s, p) => s + (p.preco || 0) * (p.estoque ?? 0), 0);
    const baixoEstoque = allProdutos.filter(p => (p.estoque ?? 0) <= 5).length;
    document.getElementById('statProdutos').textContent = allProdutos.length;
    document.getElementById('statCategorias').textContent = allCategorias.length;
    document.getElementById('statValor').textContent = fmt(totalValor);
    document.getElementById('statBaixoEstoque').textContent = baixoEstoque;
    document.getElementById('navCountProdutos').textContent = allProdutos.length;
    document.getElementById('navCountCategorias').textContent = allCategorias.length;
    renderDashboardTable();
    renderCharts();
  } catch(e) {
    document.getElementById('dashboardTable').innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--danger);padding:32px;font-size:13px">
      Erro ao carregar: ${e.message}<br><span style="color:var(--muted);font-size:12px">Verifique se a API está rodando e o certificado liberado</span>
    </td></tr>`;
  }
}

function renderDashboardTable() {
  const tbody = document.getElementById('dashboardTable');
  if (!allProdutos.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></div><h3>Sem produtos cadastrados</h3><p>Adicione produtos para visualizá-los aqui</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = allProdutos.slice(0, 8).map(p => {
    const cat = allCategorias.find(c => getId(c) === p.categoriaId);
    const est = getEstoqueStatus(p.estoque ?? 0);
    return `<tr>
      <td><div class="product-name-cell"><div class="product-thumb">📦</div><div><div class="product-name">${p.nome}</div></div></div></td>
      <td><span class="badge badge-blue">${cat?.nome || '—'}</span></td>
      <td><span class="price">${fmt(p.preco)}</span></td>
      <td style="font-size:13px;font-weight:600">${p.estoque ?? 0} un.</td>
      <td><span class="badge ${est.badge}">${est.label}</span></td>
    </tr>`;
  }).join('');
}

function renderCharts() {
  if (chartPrecos) chartPrecos.destroy();
  if (chartCategorias) chartCategorias.destroy();
  const top8 = [...allProdutos].sort((a,b) => b.preco - a.preco).slice(0, 8);
  chartPrecos = new Chart(document.getElementById('chartPrecos').getContext('2d'), {
    type: 'bar',
    data: {
      labels: top8.map(p => p.nome.length > 14 ? p.nome.slice(0,14)+'…' : p.nome),
      datasets: [{ data: top8.map(p => p.preco), backgroundColor: catColors.map(c => c+'22'), borderColor: catColors, borderWidth: 2, borderRadius: 6 }]
    },
    options: {
      responsive: true, plugins: { legend: { display: false } },
      scales: {
        y: { ticks: { callback: v => 'R$'+v, font: { family: 'Inter', size: 11 }, color: '#64748b' }, grid: { color: '#f1f5f9' } },
        x: { ticks: { font: { family: 'Inter', size: 11 }, color: '#64748b' }, grid: { display: false } }
      },
      animation: { duration: 600 }
    }
  });
  const catData = allCategorias.map(c => allProdutos.filter(p => p.categoriaId === getId(c)).length);
  chartCategorias = new Chart(document.getElementById('chartCategorias').getContext('2d'), {
    type: 'doughnut',
    data: { labels: allCategorias.map(c => c.nome), datasets: [{ data: catData, backgroundColor: catColors, borderWidth: 3, borderColor: '#fff', hoverOffset: 6 }] },
    options: {
      responsive: true, cutout: '68%',
      plugins: { legend: { position: 'bottom', labels: { padding: 14, font: { family: 'Inter', size: 11 }, color: '#64748b' } } },
      animation: { duration: 600 }
    }
  });
}


async function loadProdutos() {
  document.getElementById('produtosTable').innerHTML = `<tr class="loading-row"><td colspan="7"><div class="spinner" style="margin:auto"></div></td></tr>`;
  try {
    [allProdutos, allCategorias] = await Promise.all([apiFetch(ROTAS.produtos), apiFetch(ROTAS.categorias)]);
    populateCategoriaFilter();
    renderProdutos(allProdutos);
  } catch(e) {
    document.getElementById('produtosTable').innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--danger);padding:32px">Erro: ${e.message}</td></tr>`;
  }
}

function populateCategoriaFilter() {
  const s1 = document.getElementById('filterCategoria');
  s1.innerHTML = '<option value="">Todas as categorias</option>';
  allCategorias.forEach(c => s1.innerHTML += `<option value="${getId(c)}">${c.nome}</option>`);
  const s2 = document.getElementById('produtoCategoriaId');
  s2.innerHTML = '<option value="">Selecione uma categoria</option>';
  allCategorias.forEach(c => s2.innerHTML += `<option value="${getId(c)}">${c.nome}</option>`);
}

function renderProdutos(list) {
  const tbody = document.getElementById('produtosTable');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg></div><h3>Nenhum produto encontrado</h3><p>Tente outro filtro ou adicione um novo produto</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = list.map(p => {
    const cat = allCategorias.find(c => getId(c) === p.categoriaId);
    const id = getId(p); const est = getEstoqueStatus(p.estoque ?? 0);
    return `<tr>
      <td><span class="id-chip">#${id}</span></td>
      <td><div class="product-name-cell"><div class="product-thumb">📦</div><div><div class="product-name">${p.nome}</div><div class="product-desc">${p.descricao || '—'}</div></div></div></td>
      <td><span class="price">${fmt(p.preco)}</span></td>
      <td style="font-weight:600">${p.estoque ?? 0} un.</td>
      <td><span class="badge badge-blue">${cat?.nome || '—'}</span></td>
      <td><span class="badge ${est.badge}">${est.label}</span></td>
      <td><div class="td-actions"><button class="btn btn-ghost btn-xs" onclick="editProduto(${id})">Editar</button><button class="btn btn-danger btn-xs" onclick="deleteProduto(${id})">Excluir</button></div></td>
    </tr>`;
  }).join('');
}

function filterProdutos(search) {
  const q = (search ?? document.querySelector('#section-produtos .search-input')?.value ?? '').toLowerCase();
  const catId = document.getElementById('filterCategoria').value;
  renderProdutos(allProdutos.filter(p => {
    return (!q || p.nome.toLowerCase().includes(q) || (p.descricao||'').toLowerCase().includes(q))
      && (!catId || String(p.categoriaId) === catId);
  }));
}

function openModalProduto(produto = null) {
  document.getElementById('produtoId').value = produto ? getId(produto) : '';
  document.getElementById('produtoNome').value = produto?.nome || '';
  document.getElementById('produtoDescricao').value = produto?.descricao || '';
  document.getElementById('produtoPreco').value = produto?.preco || '';
  document.getElementById('produtoEstoque').value = produto?.estoque ?? '';
  document.getElementById('produtoCategoriaId').value = produto?.categoriaId || '';
  document.getElementById('produtoImagemUrl').value = produto?.imagemUrl || '';
  document.getElementById('modalProdutoTitle').textContent = produto ? 'Editar Produto' : 'Novo Produto';
  document.getElementById('modalProduto').classList.add('open');
}

function editProduto(id) { const p = allProdutos.find(x => getId(x) === id); if (p) openModalProduto(p); }

async function saveProduto() {
  const id = document.getElementById('produtoId').value;
  const nome = document.getElementById('produtoNome').value.trim();
  const preco = parseFloat(document.getElementById('produtoPreco').value);
  const estoque = parseInt(document.getElementById('produtoEstoque').value);
  const categoriaId = parseInt(document.getElementById('produtoCategoriaId').value);
  if (!nome) { toast('Informe o nome do produto', 'error'); return; }
  if (isNaN(preco) || preco < 0) { toast('Informe um preço válido', 'error'); return; }
  if (!categoriaId) { toast('Selecione uma categoria', 'error'); return; }
  const body = { nome, descricao: document.getElementById('produtoDescricao').value, preco, estoque: isNaN(estoque) ? 0 : estoque, categoriaId, imagemUrl: document.getElementById('produtoImagemUrl').value };
  try {
    if (id) { await apiFetch(`${ROTAS.produtos}/${id}`, { method: 'PUT', body: JSON.stringify({ ...body, produtoId: parseInt(id) }) }); toast('Produto atualizado com sucesso!'); }
    else { await apiFetch(ROTAS.produtos, { method: 'POST', body: JSON.stringify(body) }); toast('Produto cadastrado com sucesso!'); }
    closeModal('modalProduto'); loadProdutos();
  } catch(e) { toast(`Erro ao salvar: ${e.message}`, 'error'); }
}

async function deleteProduto(id) {
  if (!confirm('Confirmar exclusão deste produto?')) return;
  try { await apiFetch(`${ROTAS.produtos}/${id}`, { method: 'DELETE' }); toast('Produto excluído!'); loadProdutos(); }
  catch(e) { toast(`Erro: ${e.message}`, 'error'); }
}


async function loadCategorias() {
  document.getElementById('categoriasTable').innerHTML = `<tr class="loading-row"><td colspan="5"><div class="spinner" style="margin:auto"></div></td></tr>`;
  try {
    [allCategorias, allProdutos] = await Promise.all([apiFetch(ROTAS.categorias), apiFetch(ROTAS.produtos)]);
    renderCategorias(allCategorias);
  } catch(e) {
    document.getElementById('categoriasTable').innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--danger);padding:32px">Erro: ${e.message}</td></tr>`;
  }
}

function renderCategorias(list) {
  const tbody = document.getElementById('categoriasTable');
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg></div><h3>Nenhuma categoria</h3><p>Crie categorias para organizar seus produtos</p></div></td></tr>`;
    return;
  }
  tbody.innerHTML = list.map(c => {
    const id = getId(c); const qtd = allProdutos.filter(p => p.categoriaId === id).length;
    return `<tr>
      <td><span class="id-chip">#${id}</span></td>
      <td style="font-weight:600">${c.nome}</td>
      <td style="color:var(--muted);font-size:12px">${c.descricao || '—'}</td>
      <td><span class="badge ${qtd > 0 ? 'badge-blue' : 'badge-gray'}">${qtd} produto${qtd !== 1 ? 's' : ''}</span></td>
      <td><div class="td-actions"><button class="btn btn-ghost btn-xs" onclick="editCategoria(${id})">Editar</button><button class="btn btn-danger btn-xs" onclick="deleteCategoria(${id})">Excluir</button></div></td>
    </tr>`;
  }).join('');
}

function filterCategorias(q) { renderCategorias(allCategorias.filter(c => c.nome.toLowerCase().includes(q.toLowerCase()))); }

function openModalCategoria(cat = null) {
  document.getElementById('categoriaId').value = cat ? getId(cat) : '';
  document.getElementById('categoriaNome').value = cat?.nome || '';
  document.getElementById('categoriaDescricao').value = cat?.descricao || '';
  document.getElementById('categoriaImagemUrl').value = cat?.imagemUrl || '';
  document.getElementById('modalCategoriaTitle').textContent = cat ? 'Editar Categoria' : 'Nova Categoria';
  document.getElementById('modalCategoria').classList.add('open');
}

function editCategoria(id) { const c = allCategorias.find(x => getId(x) === id); if (c) openModalCategoria(c); }

async function saveCategoria() {
  const id = document.getElementById('categoriaId').value;
  const nome = document.getElementById('categoriaNome').value.trim();
  if (!nome) { toast('Informe o nome da categoria', 'error'); return; }
  const body = { nome, descricao: document.getElementById('categoriaDescricao').value, imagemUrl: document.getElementById('categoriaImagemUrl').value };
  try {
    if (id) { await apiFetch(`${ROTAS.categorias}/${id}`, { method: 'PUT', body: JSON.stringify({ ...body, categoriaId: parseInt(id) }) }); toast('Categoria atualizada!'); }
    else { await apiFetch(ROTAS.categorias, { method: 'POST', body: JSON.stringify(body) }); toast('Categoria criada!'); }
    closeModal('modalCategoria'); loadCategorias();
  } catch(e) { toast(`Erro: ${e.message}`, 'error'); }
}

async function deleteCategoria(id) {
  if (!confirm('Confirmar exclusão desta categoria?')) return;
  try { await apiFetch(`${ROTAS.categorias}/${id}`, { method: 'DELETE' }); toast('Categoria excluída!'); loadCategorias(); }
  catch(e) { toast(`Erro: ${e.message}`, 'error'); }
}


function closeModal(id) { document.getElementById(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) closeModal(o.id); }));

document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('gestor_logged') === '1') {
    document.getElementById('loginPage').style.display = 'none';
    document.getElementById('appPage').classList.remove('hidden');
    testConnection();
    const section = localStorage.getItem('gestor_section') || 'dashboard';
    const btn = document.querySelector(`.nav-item[onclick*="${section}"]`);
    showSection(section, btn);
  }
});