// ============================================
// СТРАНИЦА ПРОФИЛЯ
// ============================================

let profileUserId = null;
let profileCurrentUser = null;
let profileData = null;

// Получаем ID пользователя из URL (если есть)
const urlParamsProfile = new URLSearchParams(window.location.search);
const userIdFromUrlProfile = urlParamsProfile.get('id');

// Ждём загрузку Supabase
async function waitForSupabaseProfile() {
    let attempts = 0;
    while (!window.supabaseClient && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
    }
    return window.supabaseClient;
}

// Загрузка профиля
async function loadProfile() {
    if (userIdFromUrlProfile) {
        profileUserId = userIdFromUrlProfile;
    } else if (profileCurrentUser) {
        profileUserId = profileCurrentUser.id;
    } else {
        profileUserId = null;
    }
    
    if (!profileUserId) {
        showProfileError('Пользователь не найден');
        return;
    }
    
    try {
        const profile = await window.supabaseClient.getProfile(profileUserId);
        profileData = profile;
        renderProfile(profile);
        await loadUserWorks();
        await loadUserVacancies();
        await checkFollowStatusProfile();
    } catch (error) {
        console.error('Ошибка загрузки профиля:', error);
        showProfileError('Профиль не найден');
    }
}

function renderProfile(profile) {
    const name = profile.full_name || profile.username || 'Пользователь';
    const avatar = profile.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=120&bold=true&name=${encodeURIComponent(name)}`;
    
    const nameElement = document.getElementById('profileName');
    if (nameElement) nameElement.textContent = name;
    
    const bioElement = document.getElementById('profileBio');
    if (bioElement) bioElement.textContent = profile.bio || 'Пока ничего не рассказал о себе';
    
    const locationSpan = document.querySelector('.profile-location');
    if (locationSpan) {
        locationSpan.innerHTML = `<i class="fas fa-map-marker-alt"></i> ${profile.location || 'Не указано'}`;
    }
    
    const websiteSpan = document.querySelector('.profile-website');
    if (websiteSpan) {
        websiteSpan.innerHTML = profile.website 
            ? `<i class="fas fa-globe"></i> <a href="${profile.website}" target="_blank">${profile.website}</a>`
            : `<i class="fas fa-globe"></i> Не указан`;
    }
    
    const toolsContainer = document.querySelector('.profile-tools');
    if (toolsContainer) {
        const tools = profile.tools || [];
        toolsContainer.innerHTML = tools.length > 0 
            ? tools.map(tool => `<span class="tool-tag">${escapeHtmlProfile(tool)}</span>`).join('')
            : '<span class="tool-tag">Инструменты не указаны</span>';
    }
    
    const avatarLarge = document.querySelector('.profile-avatar-large img');
    if (avatarLarge) avatarLarge.src = avatar;
    
    const editBtn = document.getElementById('editProfileBtn');
    if (editBtn) {
        if (profileCurrentUser && profileCurrentUser.id === profileUserId) {
            editBtn.style.display = 'flex';
        } else {
            editBtn.style.display = 'none';
        }
    }
    
    const followBtn = document.getElementById('followBtn');
    if (followBtn) {
        if (profileCurrentUser && profileCurrentUser.id !== profileUserId) {
            followBtn.style.display = 'flex';
        } else {
            followBtn.style.display = 'none';
        }
    }
    // Отображение баннера
    const bannerImgElement = document.getElementById('bannerImg');
    if (bannerImgElement && profile.banner_url) {
        bannerImgElement.src = profile.banner_url;
        bannerImgElement.style.display = 'block';
    } else if (bannerImgElement) {
        bannerImgElement.style.display = 'none';
    }
}

async function loadUserWorks() {
    try {
        const works = await window.supabaseClient.getUserWorks(profileUserId);
        const worksCount = document.getElementById('worksCount');
        if (worksCount) worksCount.textContent = works.length;
        renderProfileWorks(works);
    } catch (error) {
        console.error('Ошибка загрузки работ:', error);
    }
}

function renderProfileWorks(works) {
    const container = document.getElementById('profileWorksGrid');
    if (!container) return;
    
    if (works.length === 0) {
        container.innerHTML = '<div class="empty-state" style="grid-column: 1/-1; text-align: center; padding: 40px;"><i class="fas fa-images"></i><p>Пока нет работ</p></div>';
        return;
    }
    
    container.innerHTML = works.map(work => `
        <div class="work-card">
            <a href="work-detail.html?id=${work.id}" style="text-decoration: none; color: inherit;">
                <img src="${work.cover_image_url || 'https://ui-avatars.com/api/?background=8A8861&color=fff&size=320x240&bold=true&name=No+Image'}" class="card-image" loading="lazy">
                <div class="card-info">
                    <div class="author">
                        <div class="author-icon"><i class="fas fa-user"></i></div>
                        <span class="author-name">${escapeHtmlProfile(work.title)}</span>
                    </div>
                    <div class="stats">
                        <div class="stat-item"><i class="fas fa-heart"></i> ${work.likes_count || 0}</div>
                        <div class="stat-item"><i class="fas fa-eye"></i> ${work.views_count || 0}</div>
                    </div>
                </div>
            </a>
        </div>
    `).join('');
}

async function loadUserVacancies() {
    try {
        const vacancies = await window.supabaseClient.getUserVacancies(profileUserId);
        const vacanciesCount = document.getElementById('vacanciesCount');
        if (vacanciesCount) vacanciesCount.textContent = vacancies.length;
        renderProfileVacancies(vacancies);
    } catch (error) {
        console.error('Ошибка загрузки вакансий:', error);
    }
}

function renderProfileVacancies(vacancies) {
    const container = document.getElementById('profileVacanciesList');
    if (!container) return;
    
    if (vacancies.length === 0) {
        container.innerHTML = '<div class="empty-state"><p>Пока нет вакансий</p></div>';
        return;
    }
    
    container.innerHTML = vacancies.map(vac => `
        <div class="vacancy-card">
            <div class="vacancy-header">
                <h3 class="vacancy-title">${escapeHtmlProfile(vac.title)}</h3>
            </div>
            <div class="salary">${escapeHtmlProfile(vac.salary || 'Зарплата не указана')}</div>
            <div class="experience-company">
                <span class="experience">${escapeHtmlProfile(vac.experience || 'Опыт не указан')}</span>
            </div>
            <div class="location"><i class="fas fa-map-marker-alt"></i> ${escapeHtmlProfile(vac.location || 'Локация не указана')}</div>
        </div>
    `).join('');
}

async function checkFollowStatusProfile() {
    if (!profileCurrentUser || profileCurrentUser.id === profileUserId) return;
    
    try {
        const isFollowing = await window.supabaseClient.isFollowing(profileUserId);
        const followBtn = document.getElementById('followBtn');
        if (followBtn) {
            followBtn.innerHTML = isFollowing ? '<i class="fas fa-user-check"></i> Подписан' : '<i class="fas fa-user-plus"></i> Подписаться';
            followBtn.style.backgroundColor = isFollowing ? '#8A8861' : '';
        }
    } catch (error) {
        console.error('Ошибка:', error);
    }
}

async function handleFollowProfile() {
    if (!profileCurrentUser) {
        alert('Войдите, чтобы подписаться');
        window.location.href = 'auth.html';
        return;
    }
    
    try {
        const isFollowing = await window.supabaseClient.isFollowing(profileUserId);
        
        if (isFollowing) {
            await window.supabaseClient.unfollowUser(profileUserId);
            const followBtn = document.getElementById('followBtn');
            followBtn.innerHTML = '<i class="fas fa-user-plus"></i> Подписаться';
            followBtn.style.backgroundColor = '';
        } else {
            await window.supabaseClient.followUser(profileUserId);
            const followBtn = document.getElementById('followBtn');
            followBtn.innerHTML = '<i class="fas fa-user-check"></i> Подписан';
            followBtn.style.backgroundColor = '#8A8861';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка');
    }
}

// Редактирование профиля
const editBtnProfile = document.getElementById('editProfileBtn');
const modalProfile = document.getElementById('editProfileModal');
const closeBtnProfile = document.querySelector('.modal-close');

editBtnProfile?.addEventListener('click', () => {
    if (profileData) {
        const editName = document.getElementById('editName');
        const editBio = document.getElementById('editBio');
        const editLocation = document.getElementById('editLocation');
        const editWebsite = document.getElementById('editWebsite');
        const editTools = document.getElementById('editTools');
        
        if (editName) editName.value = profileData.full_name || '';
        if (editBio) editBio.value = profileData.bio || '';
        if (editLocation) editLocation.value = profileData.location || '';
        if (editWebsite) editWebsite.value = profileData.website || '';
        if (editTools) editTools.value = (profileData.tools || []).join(', ');
        
        if (modalProfile) modalProfile.style.display = 'flex';
    }
});

closeBtnProfile?.addEventListener('click', () => {
    if (modalProfile) modalProfile.style.display = 'none';
});

window.addEventListener('click', (e) => {
    if (e.target === modalProfile) {
        if (modalProfile) modalProfile.style.display = 'none';
    }
});

document.getElementById('editProfileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const editTools = document.getElementById('editTools');
    const tools = editTools ? editTools.value.split(',').map(t => t.trim()).filter(t => t) : [];
    
    const editName = document.getElementById('editName');
    const editBio = document.getElementById('editBio');
    const editLocation = document.getElementById('editLocation');
    const editWebsite = document.getElementById('editWebsite');
    
    try {
        await window.supabaseClient.updateProfile({
            fullName: editName ? editName.value : '',
            bio: editBio ? editBio.value : '',
            location: editLocation ? editLocation.value : '',
            website: editWebsite ? editWebsite.value : '',
            tools: tools,
            profession: profileData?.profession
        });
        
        if (modalProfile) modalProfile.style.display = 'none';
        alert('Профиль обновлён!');
        location.reload();
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Не удалось обновить профиль');
    }
});

// Переключение вкладок
document.querySelectorAll('.profile-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const tabId = tab.getAttribute('data-tab');
        
        document.querySelectorAll('.profile-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        document.querySelectorAll('.profile-tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        const activeTab = document.getElementById(`${tabId}-tab`);
        if (activeTab) activeTab.classList.add('active');
    });
});

const followBtnProfile = document.getElementById('followBtn');
if (followBtnProfile) {
    followBtnProfile.addEventListener('click', handleFollowProfile);
}

function escapeHtmlProfile(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showProfileError(message) {
    const container = document.querySelector('.profile-page .container');
    if (container) {
        container.innerHTML = `<div class="error-message" style="text-align: center; padding: 60px;"><p>${escapeHtmlProfile(message)}</p><a href="index.html" class="btn-primary">На главную</a></div>`;
    }
}

// ============================================
// ЗАГРУЗКА АВАТАРА
// ============================================

const uploadAvatarBtn = document.getElementById('uploadAvatarBtn');
const avatarInput = document.getElementById('avatarInput');
const profileAvatarImg = document.getElementById('profileAvatarImg');

// Кнопка загрузки
uploadAvatarBtn?.addEventListener('click', () => {
    avatarInput.click();
});

// Обработка выбора файла
avatarInput?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Проверка типа файла
    if (!file.type.startsWith('image/')) {
        alert('Пожалуйста, выберите изображение');
        return;
    }
    
    // Проверка размера (максимум 5 МБ)
    if (file.size > 5 * 1024 * 1024) {
        alert('Размер изображения не должен превышать 5 МБ');
        return;
    }
    
    try {
        // Показываем индикатор загрузки
        uploadAvatarBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i>';
        uploadAvatarBtn.disabled = true;
        
        // Загружаем аватар
        const avatarUrl = await window.supabaseClient.uploadAvatar(file);
        
        // Обновляем отображение
        if (profileAvatarImg) profileAvatarImg.src = avatarUrl;
        
        // Обновляем аватар в шапке (если страница та же)
        const headerAvatar = document.querySelector('.profile-avatar img');
        if (headerAvatar) headerAvatar.src = avatarUrl;
        
        alert('Аватар успешно обновлён!');
        
        // Перезагружаем страницу для обновления всех данных
        setTimeout(() => location.reload(), 500);
        
    } catch (error) {
        console.error('Ошибка загрузки аватара:', error);
        alert('Не удалось загрузить аватар: ' + error.message);
    } finally {
        uploadAvatarBtn.innerHTML = '<i class="fas fa-camera"></i>';
        uploadAvatarBtn.disabled = false;
        avatarInput.value = '';
    }
});

// ============================================
// ЗАГРУЗКА БАННЕРА
// ============================================

const uploadBannerBtn = document.getElementById('uploadBannerBtn');
const bannerInput = document.getElementById('bannerInput');
const bannerImg = document.getElementById('bannerImg');
const profileBanner = document.getElementById('profileBanner');

// Функция для обновления баннера в БД
async function updateBanner(bannerUrl) {
    if (!profileCurrentUser) throw new Error('Пользователь не авторизован');
    
    const supabase = window.supabaseClient.getSupabaseClient();
    
    const { error } = await supabase
        .from('profiles')
        .update({
            banner_url: bannerUrl,
            updated_at: new Date()
        })
        .eq('id', profileCurrentUser.id);
    
    if (error) throw error;
}

// Загрузка баннера
async function uploadBanner(file) {
    if (!profileCurrentUser) throw new Error('Пользователь не авторизован');
    
    // Загружаем файл в Storage
    const fileExt = file.name.split('.').pop();
    const fileName = `banner_${profileCurrentUser.id}_${Date.now()}.${fileExt}`;
    const filePath = `banners/${fileName}`;
    
    const supabase = window.supabaseClient.getSupabaseClient();
    
    const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file);
    
    if (uploadError) throw uploadError;
    
    // Получаем публичный URL
    const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);
    
    // Обновляем URL баннера в профиле
    await updateBanner(publicUrl);
    
    return publicUrl;
}

// Кнопка загрузки баннера
if (uploadBannerBtn) {
    uploadBannerBtn.addEventListener('click', () => {
        bannerInput.click();
    });
}

// Обработка выбора файла баннера
if (bannerInput) {
    bannerInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        
        // Проверка типа файла
        if (!file.type.startsWith('image/')) {
            alert('Пожалуйста, выберите изображение');
            return;
        }
        
        // Проверка размера (максимум 10 МБ)
        if (file.size > 10 * 1024 * 1024) {
            alert('Размер изображения не должен превышать 10 МБ');
            return;
        }
        
        try {
            // Показываем индикатор загрузки
            uploadBannerBtn.innerHTML = '<i class="fas fa-spinner fa-pulse"></i> Загрузка...';
            uploadBannerBtn.disabled = true;
            
            // Загружаем баннер
            const bannerUrl = await uploadBanner(file);
            
            // Обновляем отображение
            if (bannerImg) bannerImg.src = bannerUrl;
            if (profileBanner) profileBanner.style.background = 'none';
            
            alert('Баннер успешно обновлён!');
            
        } catch (error) {
            console.error('Ошибка загрузки баннера:', error);
            alert('Не удалось загрузить баннер: ' + (error.message || 'Попробуйте позже'));
        } finally {
            if (uploadBannerBtn) {
                uploadBannerBtn.innerHTML = '<i class="fas fa-camera"></i> Загрузить баннер';
                uploadBannerBtn.disabled = false;
            }
            if (bannerInput) bannerInput.value = '';
        }
    });
}

// Инициализация
(async () => {
    try {
        await waitForSupabaseProfile();
        
        if (window.supabaseClient) {
            profileCurrentUser = await window.supabaseClient.getCurrentUser();
        }
        await loadProfile();
    } catch (error) {
        console.error('Ошибка инициализации:', error);
    }
})();