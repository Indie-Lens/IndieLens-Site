function escapeHtmlProfile(texto) {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
}

function obterDadosSessaoPerfil(page) {
    const nomeSessao = (sessionStorage.getItem('NOME_USUARIO') || '').trim();
    const emailSessao = (sessionStorage.getItem('EMAIL_USUARIO') || '').trim();
    const avatarSessao = (sessionStorage.getItem('AVATAR_USUARIO') || '').trim();
    const twitchSessao = (sessionStorage.getItem('TWITCH_STREAMER') || '').trim();
    const canalSessao = (sessionStorage.getItem('URL_CANAL_STREAMER') || '').trim();
    const fallbackNome = page === 'developer' ? 'Desenvolvedor' : 'Streamer';

    return {
        name: nomeSessao || fallbackNome,
        email: emailSessao || 'E-mail não informado',
        role: page,
        avatar: avatarSessao || 'https://marketplace.canva.com/Dz63E/MAF4KJDz63E/1/tl/canva-%C3%ADcone-do-usu%C3%A1rio-MAF4KJDz63E.png',
        twitch: twitchSessao || nomeSessao || 'Canal Twitch não vinculado',
        channel: canalSessao || nomeSessao || 'Canal YouTube não vinculado',
        games: page === 'streamer' ? ['celeste-e1534205369647.jpg', 'StardewValleyBanner.png', 'yakuza.png'] : []
    };
}

const page = document.body.dataset.profile === 'developer' ? 'developer' : 'streamer';
const data = obterDadosSessaoPerfil(page);
const root = document.querySelector('#profile-app');

root.innerHTML = `<div class="profile-shell ${page} leadgame-shell"><div id="profile-sidebar" class="dashboard-sidebar-host"></div><main class="profile-main"><header class="profile-header"><h1>Configurações</h1></header><p class="notice">Gerencie suas informações e preferências da conta.</p><section class="profile-section"><h2>Perfil</h2><div class="profile-grid"><article class="profile-card identity-card"><div class="avatar-wrap"><img class="avatar" src="${escapeHtmlProfile(data.avatar)}" alt="Foto de perfil de ${escapeHtmlProfile(data.name)}"><button class="icon-button avatar-edit" data-modal="photo" aria-label="Editar foto"><i data-lucide="camera" aria-hidden="true"></i></button></div><div class="identity-copy"><div class="display-name"><span>${escapeHtmlProfile(data.name)}</span><button class="inline-edit" data-modal="name" aria-label="Editar nome"><i data-lucide="pencil" aria-hidden="true"></i></button></div>${page === 'streamer' ? `<div class="account-links"><div class="account-link"><span class="service twitch" aria-hidden="true"><i data-lucide="radio"></i></span><span>${escapeHtmlProfile(data.twitch)}</span><button class="inline-edit" data-modal="channel" aria-label="Editar canal Twitch"><i data-lucide="pencil" aria-hidden="true"></i></button></div><div class="account-link"><span class="service youtube" aria-hidden="true"><i data-lucide="video"></i></span><span>${escapeHtmlProfile(data.channel)}</span><button class="inline-edit" data-modal="channel" aria-label="Editar canal YouTube"><i data-lucide="pencil" aria-hidden="true"></i></button></div></div>` : ''}</div></article><article class="profile-card account-card"><div class="account-row"><span class="account-icon" aria-hidden="true"><i data-lucide="mail"></i></span><span class="account-value">${escapeHtmlProfile(data.email)}</span><button class="inline-edit" data-modal="email" aria-label="Editar e-mail"><i data-lucide="pencil" aria-hidden="true"></i></button></div><div class="account-row"><span class="account-icon" aria-hidden="true"><i data-lucide="lock-keyhole"></i></span><span class="account-value">••••••••••••••••</span><button class="inline-edit" data-modal="password" aria-label="Editar senha"><i data-lucide="pencil" aria-hidden="true"></i></button></div></article></div></section><section class="profile-section"><h2>Preferências</h2><div class="preferences-grid"><article class="profile-card favorite-games"><div><div class="small-title"><i data-lucide="gamepad-2" aria-hidden="true"></i> Jogos favoritos</div><div class="games-list">${data.games.map((g) => `<span class="game-cover-wrap"><img class="game-cover" src="../../assets/imgs/${escapeHtmlProfile(g)}" alt="Jogo favorito"><span class="game-remove" aria-hidden="true"></span></span>`).join('') || '<span class="chip">Adicione jogos ao seu perfil</span>'}</div></div></article><article class="profile-card favorite-genres"><div><div class="small-title"><i data-lucide="tags" aria-hidden="true"></i> Gêneros favoritos <button class="inline-edit" data-modal="genres" aria-label="Editar gêneros favoritos"><i data-lucide="pencil" aria-hidden="true"></i></button></div><div class="chips"><span class="chip">Ação</span><span class="chip">Aventura</span><span class="chip">Terror</span></div></div></article><div class="preference-stack"><label class="setting-row"><span class="setting-icon" aria-hidden="true"><i data-lucide="bell"></i></span><span class="setting-copy"><strong>Notificações</strong>Ativar/Desativar o alerta sonoro das notificações</span><input class="toggle" type="checkbox" checked aria-label="Ativar notificações"></label><label class="setting-row"><span class="setting-icon" aria-hidden="true"><i data-lucide="moon"></i></span><span class="setting-copy"><strong>Modo de exibição</strong>Altere o modo de exibição para reduzir o cansaço visual em ambientes com pouca luz.</span><input class="toggle" type="checkbox" checked aria-label="Modo escuro"></label></div></div></section></main></div><div id="modal-root"></div>`;

if (window.lucide) lucide.createIcons();

window.loadDashboardSidebar(
    document.querySelector('#profile-sidebar'),
    page === 'developer' ? '/Dashboard/LeadGame/sidebarLeadGame.html' : '/Dashboard/Streamer/sidebarStreamer.html'
);

const modalContent = {
    photo: ['Editar foto de perfil', 'Escolha uma imagem para representar você.', 'URL da imagem'],
    name: ['Editar nome', 'Atualize o nome exibido no seu perfil.', 'Nome completo'],
    email: ['Editar e-mail', 'Informe o novo e-mail da sua conta.', 'Novo e-mail'],
    password: ['Editar senha', 'Informe sua senha atual e defina uma nova.', 'Senha antiga', 'Nova senha', 'Confirmar nova senha'],
    channel: ['Editar canal', 'Informe o nome e o link do seu canal.', 'Nome do canal', 'Link do canal'],
    genres: ['Editar gêneros favoritos', 'Adicione ou atualize os gêneros que você acompanha.', 'Gêneros (separados por vírgula)']
};

document.addEventListener('click', (e) => {
    const button = e.target.closest('[data-modal]');
    if (button) {
        const [title, description, label, secondLabel, thirdLabel] = modalContent[button.dataset.modal];
        document.querySelector('#modal-root').innerHTML = `<div class="modal-backdrop" role="presentation"><form class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">${title}</h2><p>${description}</p><label for="modal-value">${label}</label><input id="modal-value" type="${button.dataset.modal === 'password' ? 'password' : 'text'}" autocomplete="${button.dataset.modal === 'password' ? 'current-password' : 'off'}" required>${secondLabel ? `<label for="modal-value-secondary">${secondLabel}</label><input id="modal-value-secondary" type="${button.dataset.modal === 'channel' ? 'url' : 'password'}" autocomplete="${button.dataset.modal === 'channel' ? 'url' : 'new-password'}" required>` : ''}${thirdLabel ? `<label for="modal-value-confirm">${thirdLabel}</label><input id="modal-value-confirm" type="password" autocomplete="new-password" required>` : ''}<div class="modal-actions"><button class="button cancel" type="button">Cancelar</button><button class="button primary" type="submit">Salvar</button></div></form></div>`;
        if (window.lucide) lucide.createIcons({ root: document.querySelector('#modal-root') });
        document.querySelector('#modal-value').focus();
        document.querySelector('#modal-value-confirm')?.addEventListener('input', (event) => event.target.setCustomValidity(''));
    }
    if (e.target.closest('.cancel') || e.target.classList.contains('modal-backdrop')) {
        document.querySelector('#modal-root').innerHTML = '';
    }
});

document.addEventListener('submit', (e) => {
    if (e.target.matches('.modal')) {
        e.preventDefault();
        if (document.querySelector('#modal-title')?.textContent === 'Editar senha') {
            const newPassword = document.querySelector('#modal-value-secondary');
            const confirmation = document.querySelector('#modal-value-confirm');
            if (newPassword.value !== confirmation.value) {
                confirmation.setCustomValidity('A nova senha e a confirmação precisam ser iguais.');
                confirmation.reportValidity();
                return;
            }
        }
        document.querySelector('#modal-root').innerHTML = '';
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = 'Alteração salva nesta demonstração.';
        document.body.append(toast);
        setTimeout(() => toast.remove(), 2600);
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.querySelector('#modal-root').innerHTML = '';
});
