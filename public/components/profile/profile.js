function escapeHtmlProfile(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

const AVATAR_PADRAO = 'https://marketplace.canva.com/Dz63E/MAF4KJDz63E/1/tl/canva-%C3%ADcone-do-usu%C3%A1rio-MAF4KJDz63E.png';
const CAPA_FALLBACK = '../../assets/imgs/Logo.jpeg';
const page = document.body.dataset.profile === 'developer' ? 'developer' : 'streamer';
const root = document.querySelector('#profile-app');

let perfilAtual = {
    id: Number(sessionStorage.getItem('ID_USUARIO')) || null,
    nome: (sessionStorage.getItem('NOME_USUARIO') || '').trim() || (page === 'developer' ? 'Lead Game' : 'Streamer'),
    email: (sessionStorage.getItem('EMAIL_USUARIO') || '').trim() || 'E-mail não informado',
    nomeTwitch: (sessionStorage.getItem('TWITCH_STREAMER') || '').trim(),
    urlCanal: (sessionStorage.getItem('URL_CANAL_STREAMER') || '').trim(),
    nomeEstudio: (sessionStorage.getItem('NOME_ESTUDIO') || '').trim(),
    urlEstudio: (sessionStorage.getItem('URL_ESTUDIO') || '').trim(),
    tipoJogo: (sessionStorage.getItem('TIPO_JOGO') || '').trim(),
    configuracao: {
        base_atualizada: true,
        promo: true,
        lancamento: true,
        trends: true
    },
    jogosFavoritos: []
};

let modalTipoAtivo = null;

function resolverCapaJogo(url) {
    if (typeof url !== 'string' || !url.trim()) return CAPA_FALLBACK;
    const limpa = url.trim();
    const lower = limpa.toLowerCase();
    if (lower.startsWith('javascript:') || lower.startsWith('data:')) return CAPA_FALLBACK;
    return limpa;
}

function extrairGenerosFavoritos(perfil) {
    if (page === 'developer') {
        return String(perfil.tipoJogo || '')
            .split(/[,/;]+/)
            .map((g) => g.trim())
            .filter(Boolean);
    }

    const conjunto = new Set();
    (perfil.jogosFavoritos || []).forEach((jogo) => {
        String(jogo.generos || '')
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean)
            .forEach((g) => conjunto.add(g));
    });
    return Array.from(conjunto).slice(0, 8);
}

function sincronizarSessao(perfil) {
    if (perfil.nome !== undefined && perfil.nome !== null) sessionStorage.setItem('NOME_USUARIO', perfil.nome);
    if (perfil.email !== undefined && perfil.email !== null) sessionStorage.setItem('EMAIL_USUARIO', perfil.email);
    if (perfil.nomeTwitch) sessionStorage.setItem('TWITCH_STREAMER', perfil.nomeTwitch);
    if (perfil.urlCanal) sessionStorage.setItem('URL_CANAL_STREAMER', perfil.urlCanal);
    if (perfil.nickname) sessionStorage.setItem('NICKNAME_STREAMER', perfil.nickname);
    if (perfil.nomeEstudio) sessionStorage.setItem('NOME_ESTUDIO', perfil.nomeEstudio);
    if (perfil.urlEstudio) sessionStorage.setItem('URL_ESTUDIO', perfil.urlEstudio);
    if (perfil.tipoJogo) sessionStorage.setItem('TIPO_JOGO', perfil.tipoJogo);
    if (typeof window.atualizarUsuarioSidebar === 'function') {
        window.atualizarUsuarioSidebar();
    }
}

function exibirToast(mensagem) {
    document.querySelectorAll('.toast').forEach((t) => t.remove());
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = mensagem;
    document.body.append(toast);
    setTimeout(() => toast.remove(), 2600);
}

function renderizarPerfil() {
    const generos = extrairGenerosFavoritos(perfilAtual);
    const cfg = perfilAtual.configuracao || { base_atualizada: true, promo: true, lancamento: true, trends: true };

    const identidadeLinksHtml = page === 'streamer'
        ? `<div class="account-links">
            <div class="account-link">
                <span class="service twitch" aria-hidden="true"><i data-lucide="radio"></i></span>
                <span>${escapeHtmlProfile(perfilAtual.nomeTwitch || 'Canal Twitch não vinculado')}</span>
                <button class="inline-edit" data-modal="channel" aria-label="Editar canal"><i data-lucide="pencil" aria-hidden="true"></i></button>
            </div>
            <div class="account-link">
                <span class="service youtube" aria-hidden="true"><i data-lucide="link"></i></span>
                <span>${escapeHtmlProfile(perfilAtual.urlCanal || 'URL do canal não informada')}</span>
                <button class="inline-edit" data-modal="channel" aria-label="Editar URL do canal"><i data-lucide="pencil" aria-hidden="true"></i></button>
            </div>
           </div>`
        : `<div class="account-links">
            <div class="account-link">
                <span class="service twitch" aria-hidden="true"><i data-lucide="building-2"></i></span>
                <span>${escapeHtmlProfile(perfilAtual.nomeEstudio || 'Estúdio não informado')}</span>
                <button class="inline-edit" data-modal="studio" aria-label="Editar dados do estúdio"><i data-lucide="pencil" aria-hidden="true"></i></button>
            </div>
            <div class="account-link">
                <span class="service youtube" aria-hidden="true"><i data-lucide="globe"></i></span>
                <span>${escapeHtmlProfile(perfilAtual.urlEstudio || 'URL do estúdio não informada')}</span>
            </div>
           </div>`;

    const jogosFavoritosHtml = (perfilAtual.jogosFavoritos || []).length > 0
        ? perfilAtual.jogosFavoritos.map((g) => `
            <a class="game-cover-wrap" href="/Dashboard/Streamer/pagJogo.html?id=${encodeURIComponent(g.idJogo)}" title="${escapeHtmlProfile(g.nome)}">
                <img class="game-cover" src="${escapeHtmlProfile(resolverCapaJogo(g.imagem))}" alt="${escapeHtmlProfile(g.nome)}" onerror="this.onerror=null;this.src='${CAPA_FALLBACK}';">
            </a>
        `).join('')
        : `<span class="chip">Nenhum jogo curtido ou na lista de desejos. <a href="/Dashboard/Streamer/explorarJogos.html" style="color:#9cff00;margin-left:4px;">Explorar jogos</a></span>`;

    const generosHtml = generos.length > 0
        ? generos.map((g) => `<span class="chip">${escapeHtmlProfile(g)}</span>`).join('')
        : `<span class="chip">${page === 'developer' ? 'Nenhum gênero informado' : 'Curta jogos para exibir seus gêneros'}</span>`;

    root.innerHTML = `
    <div class="profile-shell ${page} leadgame-shell">
        <div id="profile-sidebar" class="dashboard-sidebar-host"></div>
        <main class="profile-main">
            <header class="profile-header"><h1>Configurações</h1></header>
            <p class="notice">Gerencie suas informações e preferências de notificação da conta.</p>

            <section class="profile-section ${page}">
                <h2>Perfil</h2>
                <div class="profile-grid">
                    <article class="profile-card identity-card">
                        <div class="avatar-wrap">
                            <img class="avatar" src="${AVATAR_PADRAO}" alt="Foto de perfil de ${escapeHtmlProfile(perfilAtual.nome)}">
                        </div>
                        <div class="identity-copy">
                            <div class="display-name">
                                <span>${escapeHtmlProfile(perfilAtual.nome)}</span>
                                <button class="inline-edit" data-modal="name" aria-label="Editar nome"><i data-lucide="pencil" aria-hidden="true"></i></button>
                            </div>
                            ${identidadeLinksHtml}
                        </div>
                    </article>

                    <article class="profile-card account-card">
                        <div class="account-row">
                            <span class="account-icon" aria-hidden="true"><i data-lucide="mail"></i></span>
                            <span class="account-value">${escapeHtmlProfile(perfilAtual.email)}</span>
                            <button class="inline-edit" data-modal="email" aria-label="Editar e-mail"><i data-lucide="pencil" aria-hidden="true"></i></button>
                        </div>
                        <div class="account-row">
                            <span class="account-icon" aria-hidden="true"><i data-lucide="lock-keyhole"></i></span>
                            <span class="account-value">••••••••••••••••</span>
                            <button class="inline-edit" data-modal="password" aria-label="Editar senha"><i data-lucide="pencil" aria-hidden="true"></i></button>
                        </div>
                    </article>
                </div>
            </section>

            <section class="profile-section ${page}">
                <h2>Preferências</h2>
                <div class="preferences-grid">
                    ${page === 'streamer' ? `
                    <article class="profile-card favorite-games">
                        <div>
                            <div class="small-title"><i data-lucide="gamepad-2" aria-hidden="true"></i> Jogos favoritos</div>
                            <div class="games-list">${jogosFavoritosHtml}</div>
                        </div>
                    </article>` : ''}

                    <article class="profile-card favorite-genres ${page === 'developer' ? 'genre-card' : ''}">
                        <div>
                            <div class="small-title">
                                <i data-lucide="tags" aria-hidden="true"></i> ${page === 'developer' ? 'Foco do estúdio' : 'Gêneros favoritos'}
                                ${page === 'developer' ? `<button class="inline-edit" data-modal="studio" aria-label="Editar foco do estúdio"><i data-lucide="pencil" aria-hidden="true"></i></button>` : ''}
                            </div>
                            <div class="chips">${generosHtml}</div>
                        </div>
                    </article>

                    <div class="preference-stack">
                        <label class="setting-row">
                            <span class="setting-icon" aria-hidden="true"><i data-lucide="database"></i></span>
                            <span class="setting-copy"><strong>Base atualizada</strong>Receber avisos quando novas cargas de jogos chegarem</span>
                            <input class="toggle" type="checkbox" data-config-key="base_atualizada" ${cfg.base_atualizada ? 'checked' : ''} aria-label="Notificações de base atualizada">
                        </label>
                        <label class="setting-row">
                            <span class="setting-icon" aria-hidden="true"><i data-lucide="tag"></i></span>
                            <span class="setting-copy"><strong>Promoções</strong>Alertas de jogos com desconto na Steam</span>
                            <input class="toggle" type="checkbox" data-config-key="promo" ${cfg.promo ? 'checked' : ''} aria-label="Notificações de promoções">
                        </label>
                        <label class="setting-row">
                            <span class="setting-icon" aria-hidden="true"><i data-lucide="rocket"></i></span>
                            <span class="setting-copy"><strong>Lançamentos</strong>Avisos sobre novos lançamentos independentes</span>
                            <input class="toggle" type="checkbox" data-config-key="lancamento" ${cfg.lancamento ? 'checked' : ''} aria-label="Notificações de lançamentos">
                        </label>
                        <label class="setting-row">
                            <span class="setting-icon" aria-hidden="true"><i data-lucide="trending-up"></i></span>
                            <span class="setting-copy"><strong>Tendências</strong>Destaques sobre jogos e gêneros em alta</span>
                            <input class="toggle" type="checkbox" data-config-key="trends" ${cfg.trends ? 'checked' : ''} aria-label="Notificações de tendências">
                        </label>
                    </div>
                </div>
            </section>
        </main>
    </div>
    <div id="modal-root"></div>`;

    if (window.lucide) lucide.createIcons();

    window.loadDashboardSidebar(
        document.querySelector('#profile-sidebar'),
        page === 'developer' ? '/Dashboard/LeadGame/sidebarLeadGame.html' : '/Dashboard/Streamer/sidebarStreamer.html'
    );
}

const modalConfigs = {
    name: () => ({
        title: 'Editar nome',
        description: 'Atualize o nome exibido no seu perfil.',
        fields: [
            { id: 'modal-nome', label: 'Nome completo', type: 'text', value: perfilAtual.nome, maxLength: 50, required: true }
        ]
    }),
    email: () => ({
        title: 'Editar e-mail',
        description: 'Informe o novo e-mail da sua conta.',
        fields: [
            { id: 'modal-email', label: 'Novo e-mail', type: 'email', value: perfilAtual.email, maxLength: 100, required: true }
        ]
    }),
    password: () => ({
        title: 'Editar senha',
        description: 'Informe sua senha atual e defina uma nova.',
        fields: [
            { id: 'modal-senha-atual', label: 'Senha atual', type: 'password', autocomplete: 'current-password', required: true },
            { id: 'modal-nova-senha', label: 'Nova senha', type: 'password', autocomplete: 'new-password', maxLength: 45, required: true },
            { id: 'modal-confirmar-senha', label: 'Confirmar nova senha', type: 'password', autocomplete: 'new-password', maxLength: 45, required: true }
        ]
    }),
    channel: () => ({
        title: 'Editar canal',
        description: 'Atualize o nome na Twitch e a URL do seu canal.',
        fields: [
            { id: 'modal-twitch', label: 'Nome na Twitch', type: 'text', value: perfilAtual.nomeTwitch, maxLength: 50, required: true },
            { id: 'modal-url-canal', label: 'URL do canal', type: 'text', value: perfilAtual.urlCanal, maxLength: 255, required: true }
        ]
    }),
    studio: () => ({
        title: 'Editar estúdio',
        description: 'Atualize os dados do estúdio e o tipo de jogo.',
        fields: [
            { id: 'modal-estudio', label: 'Nome do estúdio', type: 'text', value: perfilAtual.nomeEstudio, maxLength: 45, required: true },
            { id: 'modal-url-estudio', label: 'URL do estúdio', type: 'text', value: perfilAtual.urlEstudio, maxLength: 245, required: true },
            { id: 'modal-tipo-jogo', label: 'Tipo / gênero principal', type: 'text', value: perfilAtual.tipoJogo, maxLength: 45, required: true }
        ]
    })
};

function abrirModalEdicao(tipo) {
    const builder = modalConfigs[tipo];
    if (!builder) return;

    modalTipoAtivo = tipo;
    const cfg = builder();
    const camposHtml = cfg.fields.map((f) => `
        <label for="${f.id}">${f.label}</label>
        <input
            id="${f.id}"
            type="${f.type}"
            value="${escapeHtmlProfile(f.value || '')}"
            ${f.maxLength ? `maxlength="${f.maxLength}"` : ''}
            ${f.autocomplete ? `autocomplete="${f.autocomplete}"` : 'autocomplete="off"'}
            ${f.required ? 'required' : ''}
        >
    `).join('');

    const modalRoot = document.querySelector('#modal-root');
    modalRoot.innerHTML = `
        <div class="modal-backdrop" role="presentation">
            <form class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
                <h2 id="modal-title">${cfg.title}</h2>
                <p>${cfg.description}</p>
                ${camposHtml}
                <p id="modal-erro" style="color:#ff8080;margin-top:10px;display:none;"></p>
                <div class="modal-actions">
                    <button class="button cancel" type="button">Cancelar</button>
                    <button class="button primary" type="submit">Salvar</button>
                </div>
            </form>
        </div>`;

    if (window.lucide) lucide.createIcons({ root: modalRoot });
    modalRoot.querySelector('input')?.focus();
}

function fecharModalEdicao() {
    modalTipoAtivo = null;
    const modalRoot = document.querySelector('#modal-root');
    if (modalRoot) modalRoot.innerHTML = '';
}

async function carregarPerfilDoBanco() {
    if (!perfilAtual.id) {
        renderizarPerfil();
        return;
    }

    try {
        const res = await fetch(`/usuarios/perfil/${encodeURIComponent(perfilAtual.id)}`);
        if (!res.ok) throw new Error('Falha ao carregar perfil');
        const dados = await res.json();
        perfilAtual = {
            ...perfilAtual,
            ...dados,
            configuracao: dados.configuracao || perfilAtual.configuracao,
            jogosFavoritos: Array.isArray(dados.jogosFavoritos) ? dados.jogosFavoritos : []
        };
        sincronizarSessao(perfilAtual);
    } catch (erro) {
        console.error('Erro ao carregar perfil:', erro);
    }

    renderizarPerfil();
}

document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-modal]');
    if (button) {
        abrirModalEdicao(button.dataset.modal);
        return;
    }
    if (e.target.closest('.cancel') || e.target.classList.contains('modal-backdrop')) {
        fecharModalEdicao();
    }
});

document.addEventListener('change', async (e) => {
    const input = e.target.closest('input[data-config-key]');
    if (!input || !perfilAtual.id) return;

    const chave = input.dataset.configKey;
    const anterior = Boolean(perfilAtual.configuracao[chave]);
    const proximo = Boolean(input.checked);
    perfilAtual.configuracao[chave] = proximo;

    try {
        const res = await fetch(`/usuarios/configuracao/${encodeURIComponent(perfilAtual.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(perfilAtual.configuracao)
        });
        if (!res.ok) throw new Error('Erro ao salvar');
        perfilAtual.configuracao = await res.json();
        exibirToast('Preferências atualizadas.');
    } catch (erro) {
        console.error(erro);
        perfilAtual.configuracao[chave] = anterior;
        input.checked = anterior;
        exibirToast('Erro ao salvar preferências.');
    }
});

document.addEventListener('submit', async (e) => {
    if (!e.target.matches('.modal')) return;
    e.preventDefault();

    if (!perfilAtual.id) {
        exibirToast('Faça login para editar seu perfil.');
        return;
    }

    const erroEl = document.querySelector('#modal-erro');
    const mostrarErro = (msg) => {
        if (!erroEl) return;
        erroEl.textContent = msg;
        erroEl.style.display = 'block';
    };

    try {
        if (modalTipoAtivo === 'password') {
            const senhaAtual = document.querySelector('#modal-senha-atual').value;
            const novaSenha = document.querySelector('#modal-nova-senha').value;
            const confirmacao = document.querySelector('#modal-confirmar-senha').value;

            if (novaSenha !== confirmacao) {
                mostrarErro('A nova senha e a confirmação precisam ser iguais.');
                return;
            }

            const res = await fetch(`/usuarios/senha/${encodeURIComponent(perfilAtual.id)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ senhaAtual, novaSenha })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                mostrarErro(json.mensagem || 'Erro ao atualizar senha.');
                return;
            }

            fecharModalEdicao();
            exibirToast('Senha atualizada com sucesso.');
            return;
        }

        let payload = {};
        if (modalTipoAtivo === 'name') {
            payload = { nome: document.querySelector('#modal-nome').value.trim() };
        } else if (modalTipoAtivo === 'email') {
            payload = { email: document.querySelector('#modal-email').value.trim() };
        } else if (modalTipoAtivo === 'channel') {
            payload = {
                nomeTwitch: document.querySelector('#modal-twitch').value.trim(),
                urlCanal: document.querySelector('#modal-url-canal').value.trim()
            };
        } else if (modalTipoAtivo === 'studio') {
            payload = {
                nomeEstudio: document.querySelector('#modal-estudio').value.trim(),
                urlEstudio: document.querySelector('#modal-url-estudio').value.trim(),
                tipoJogo: document.querySelector('#modal-tipo-jogo').value.trim()
            };
        }

        const res = await fetch(`/usuarios/perfil/${encodeURIComponent(perfilAtual.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
            mostrarErro(json.mensagem || 'Não foi possível salvar as alterações.');
            return;
        }

        perfilAtual = { ...perfilAtual, ...json };
        sincronizarSessao(perfilAtual);
        fecharModalEdicao();
        renderizarPerfil();
        exibirToast('Perfil atualizado com sucesso.');
    } catch (erro) {
        console.error(erro);
        mostrarErro('Erro de conexão ao salvar alterações.');
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') fecharModalEdicao();
});

carregarPerfilDoBanco();
