(function garantirLoggerUsuario() {
    if (window.__indieLensLogInitialized || document.querySelector('script[src*="logUsuario.js"]')) {
        return;
    }
    const script = document.createElement('script');
    script.src = '/js/logUsuario.js';
    (document.head || document.documentElement).appendChild(script);
})();

function normalizarPerfilSidebar(valor) {
    const chave = String(valor || '').trim().toUpperCase();
    if (chave === 'STREAMER' || chave === '4' || chave === '1') return 'STREAMER';
    if (chave === 'LEAD' || chave === '3' || chave === '2') return 'LEAD';
    return '';
}

(function verificarAcessoPerfil() {
    try {
        const idUsuario = String(sessionStorage.getItem('ID_USUARIO') || '').trim();
        const perfil = normalizarPerfilSidebar(sessionStorage.getItem('PERFIL_USUARIO'));
        const path = window.location.pathname.toLowerCase();

        if (!idUsuario || !perfil) {
            if (window.location.protocol !== 'file:' && path.includes('/dashboard/')) {
                window.location.replace('/login.html');
            }
            return;
        }

        if (perfil === 'STREAMER' && (path.includes('/dashboard/leadgame/') || path.includes('/dashboard/desenvolvedor/'))) {
            window.location.replace('/Dashboard/Streamer/DashboardGeral.html');
        } else if (perfil === 'LEAD' && path.includes('/dashboard/streamer/')) {
            window.location.replace('/Dashboard/LeadGame/dashPrincipalLead.html');
        }
    } catch (erro) {
        console.error('Erro ao verificar acesso do perfil:', erro);
    }
})();

const ROTULOS_PERFIL_SIDEBAR = {
    STREAMER: 'Streamer',
    LEAD: 'Lead Game',
    '1': 'Streamer',
    '2': 'Lead Game',
    '3': 'Lead Game',
    '4': 'Streamer'
};

function escaparTextoNotificacao(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

window.atualizarUsuarioSidebar = (escopo = document) => {
    try {
        const raiz = escopo && typeof escopo.querySelectorAll === 'function' ? escopo : document;
        const nome = (sessionStorage.getItem('NOME_USUARIO') || '').trim();
        const perfil = String(sessionStorage.getItem('PERFIL_USUARIO') || '').trim();
        const rotuloPerfil = ROTULOS_PERFIL_SIDEBAR[perfil];

        if (nome) {
            raiz.querySelectorAll('.nome-usuario').forEach((el) => {
                if (el.textContent !== nome) {
                    el.textContent = nome;
                }
            });
            document.querySelectorAll('.acoes-usuario .perfil .nome, .topo-direita .perfil .nome').forEach((el) => {
                if (el.textContent !== nome) {
                    el.textContent = nome;
                }
            });
        }

        if (rotuloPerfil) {
            raiz.querySelectorAll('.tipo-usuario').forEach((el) => {
                if (el.textContent !== rotuloPerfil) {
                    el.textContent = rotuloPerfil;
                }
            });
        }

        const currentPath = window.location.pathname.toLowerCase();
        raiz.querySelectorAll('.opcao[href]').forEach((link) => {
            try {
                if (new URL(link.href, window.location.href).pathname.toLowerCase() === currentPath) {
                    if (!link.classList.contains('active')) {
                        link.classList.add('active');
                    }
                }
            } catch {
                // Ignora href inválido
            }
        });

        const perfilNormalizado = normalizarPerfilSidebar(perfil);
        raiz.querySelectorAll('.btn-perfil').forEach((botao) => {
            if (!botao.getAttribute('onclick') && !botao.dataset.perfilBound) {
                botao.dataset.perfilBound = '1';
                botao.addEventListener('click', () => {
                    const destino = (perfilNormalizado === 'STREAMER' || currentPath.includes('/dashboard/streamer/'))
                        ? '/Dashboard/Streamer/Perfil.html'
                        : '/Dashboard/Desenvolvedor/Perfil.html';
                    window.location.href = destino;
                });
            }
        });

        raiz.querySelectorAll('.opcao[href$="index.html"]').forEach((linkSair) => {
            if (!linkSair.dataset.logoutBound) {
                linkSair.dataset.logoutBound = '1';
                linkSair.addEventListener('click', () => {
                    if (!window.__indieLensLogInitialized && typeof window.encerrarSessaoUsuario === 'function') {
                        window.encerrarSessaoUsuario();
                    }
                    sessionStorage.clear();
                });
            }
        });
    } catch (erro) {
        console.error('Erro ao atualizar usuário na sidebar:', erro);
    }
};

window.carregarNotificacoes = async (marcarLidasAoAbrir = false) => {
    const panel = document.getElementById('barraNotificacoes');
    if (!panel) return;

    let container = document.getElementById('listaNotificacoes');
    if (!container) {
        panel.querySelectorAll('.notificacao').forEach((el) => el.remove());
        container = document.createElement('div');
        container.id = 'listaNotificacoes';
        panel.appendChild(container);
    }

    const idUsuario = sessionStorage.ID_USUARIO || 0;

    try {
        const resposta = await fetch(`/notificacoes/listar/${idUsuario}`);
        if (!resposta.ok) throw new Error(`Falha ao buscar notificações: ${resposta.status}`);

        const notificacoes = await resposta.json();
        container.innerHTML = '';

        if (!Array.isArray(notificacoes) || notificacoes.length === 0) {
            container.innerHTML = `
                <div class="notificacao">
                    <h3>Sem notificações</h3>
                    <p>Você não possui notificações no momento.</p>
                </div>
            `;
            return;
        }

        notificacoes.forEach((n) => {
            const jaLida = Number(n.lida) === 1;
            const item = document.createElement('div');
            item.className = 'notificacao';
            item.dataset.id = n.id_notificacao;
            if (jaLida) {
                item.style.opacity = '0.6';
            }

            item.innerHTML = `
                <h3>${escaparTextoNotificacao(n.titulo)}</h3>
                <p>${escaparTextoNotificacao(n.mensagem)}</p>
                <div class="notificacao-rodape">
                    <span>${escaparTextoNotificacao(n.tipo)}</span>
                    ${jaLida
                        ? '<span class="notificacao-lida-status">Lida</span>'
                        : '<button type="button" class="btn-notificacao-ok">OK</button>'}
                </div>
            `;

            const btnOk = item.querySelector('.btn-notificacao-ok');
            if (btnOk) {
                btnOk.addEventListener('click', async () => {
                    btnOk.disabled = true;
                    btnOk.textContent = '...';
                    try {
                        const res = await fetch(`/notificacoes/ler/${encodeURIComponent(n.id_notificacao)}`, { method: 'PUT' });
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        item.style.opacity = '0.6';
                        const status = document.createElement('span');
                        status.className = 'notificacao-lida-status';
                        status.textContent = 'Lida';
                        btnOk.replaceWith(status);
                    } catch (erro) {
                        console.error('Erro ao marcar notificação como lida:', erro);
                        btnOk.disabled = false;
                        btnOk.textContent = 'OK';
                    }
                });
            }

            container.appendChild(item);
        });
    } catch (erro) {
        console.error('Erro ao carregar notificações:', erro);
        container.innerHTML = `
            <div class="notificacao">
                <h3>Indisponível</h3>
                <p>Não foi possível carregar as notificações.</p>
            </div>
        `;
    }
};

window.loadDashboardSidebar = async (host, source) => {
    if (!host) return;
    try {
        const response = await fetch(source);
        if (!response.ok) throw new Error(`Sidebar request failed: ${response.status}`);
        host.innerHTML = await response.text();
        window.atualizarUsuarioSidebar(host);
        const panel = host.querySelector('#barraNotificacoes');
        if (panel) panel.dataset.notificacoesInit = '1';
        await window.carregarNotificacoes(false);
    } catch (error) {
        console.error('Não foi possível carregar a navegação.', error);
    }
};

window.abrirNotificacoes = () => {
    if (typeof window.fecharMenuMobile === 'function') {
        window.fecharMenuMobile();
    }
    const panel = document.getElementById('barraNotificacoes');
    if (panel) {
        panel.style.display = 'block';
        panel.classList.add('notificacoes-abertas');
    }
    window.carregarNotificacoes(false);
};

window.fecharNotificacoes = () => {
    const panel = document.getElementById('barraNotificacoes');
    if (panel) {
        panel.style.display = 'none';
        panel.classList.remove('notificacoes-abertas');
    }
};

if (typeof window.abrirMenuMobile !== 'function') {
    window.abrirMenuMobile = () => {
        document.querySelector('#sidebar .left-container, #profile-sidebar .left-container, #reports-sidebar .left-container, .dashboard-sidebar-host .left-container')?.classList.add('menu-aberto');
        document.querySelector('#sidebar .fundo-menu, #profile-sidebar .fundo-menu, #reports-sidebar .fundo-menu, .dashboard-sidebar-host .fundo-menu')?.classList.add('menu-aberto');
    };
}

if (typeof window.fecharMenuMobile !== 'function') {
    window.fecharMenuMobile = () => {
        document.querySelector('#sidebar .left-container, #profile-sidebar .left-container, #reports-sidebar .left-container, .dashboard-sidebar-host .left-container')?.classList.remove('menu-aberto');
        document.querySelector('#sidebar .fundo-menu, #profile-sidebar .fundo-menu, #reports-sidebar .fundo-menu, .dashboard-sidebar-host .fundo-menu')?.classList.remove('menu-aberto');
    };
}

(function iniciarObservadorSidebar() {
    let atualizandoSidebar = false;

    function sincronizarSidebar(sidebar) {
        if (!sidebar || atualizandoSidebar) return;
        atualizandoSidebar = true;
        try {
            window.atualizarUsuarioSidebar(sidebar);
            const panel = sidebar.querySelector('#barraNotificacoes');
            if (panel && !panel.dataset.notificacoesInit) {
                panel.dataset.notificacoesInit = '1';
                window.carregarNotificacoes(false);
            }
        } catch (erro) {
            console.error('Erro ao sincronizar sidebar:', erro);
        } finally {
            atualizandoSidebar = false;
        }
    }

    function observarSidebar() {
        try {
            window.atualizarUsuarioSidebar(document);
            const sidebar = document.getElementById('sidebar');
            if (!sidebar || sidebar.dataset.observerAttached) return;

            sidebar.dataset.observerAttached = '1';
            sincronizarSidebar(sidebar);

            const observer = new MutationObserver((mutations) => {
                const alterouFilhosDiretos = mutations.some(
                    (m) => m.type === 'childList' && m.target === sidebar
                );
                if (alterouFilhosDiretos) {
                    sincronizarSidebar(sidebar);
                }
            });
            observer.observe(sidebar, { childList: true });
        } catch (erro) {
            console.error('Erro ao iniciar observador da sidebar:', erro);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', observarSidebar);
    } else {
        observarSidebar();
    }
})();
