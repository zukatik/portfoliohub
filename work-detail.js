// ============================================
// СТРАНИЦА ДЕТАЛЬНОГО ПРОСМОТРА РАБОТЫ
// ============================================

// Получаем ID работы из URL
const urlParams = new URLSearchParams(window.location.search);
const workId = parseInt(urlParams.get('id'));

let currentWork = null;
let workDetailCurrentUser = null;  // Переименовано чтобы избежать конфликта

// Ждём загрузки Supabase
async function waitForSupabase() {
    let attempts = 0;
    while (!window.supabaseClient && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
    }
    return window.supabaseClient;
}

// Загрузка работы из Supabase
// Загрузка работы из Supabase
async function loadWork() {
    const container = document.getElementById('workDetailContainer');
    if (!container) return;
    
    if (!workId) {
        container.innerHTML = '<div class="error-message" style="text-align: center; padding: 60px;"><h2>ID работы не указан</h2><a href="index.html" class="btn-primary">Вернуться на главную</a></div>';
        return;
    }
    
    container.innerHTML = '<div class="loading-spinner" style="text-align: center; padding: 60px;"><i class="fas fa-spinner fa-pulse"></i> Загрузка работы...</div>';
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        if (!supabase) throw new Error('Нет подключения к Supabase');
        
        // Загружаем работу
        const { data: work, error: workError } = await supabase
            .from('works')
            .select('*')
            .eq('id', workId)
            .single();
        
        if (workError) throw workError;
        if (!work) throw new Error('Работа не найдена');
        
        currentWork = work;
        
        // Загружаем автора отдельно
        const { data: author, error: authorError } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', work.user_id)
            .single();
        
        if (!authorError && author) {
            currentWork.author = author;
        } else {
            currentWork.author = { full_name: 'Пользователь', username: 'user' };
        }
        
        // Загружаем дополнительные изображения
        const { data: images, error: imagesError } = await supabase
            .from('work_images')
            .select('*')
            .eq('work_id', workId)
            .order('sort_order', { ascending: true });
        
        currentWork.work_images = images || [];
        
        renderWork(currentWork);
        
        // Загружаем комментарии
        await loadComments();
        
        // Проверяем, лайкнул ли пользователь
        if (workDetailCurrentUser) {
            const { data: likeData } = await supabase
                .from('likes')
                .select('id')
                .eq('user_id', workDetailCurrentUser.id)
                .eq('work_id', workId)
                .maybeSingle();
            
            updateLikeButtonState(!!likeData);
        }
        
        // ============================================
        // УВЕЛИЧИВАЕМ СЧЁТЧИК ПРОСМОТРОВ (ТОЛЬКО 1 РАЗ)
        // ============================================
        
        // Создаём ключ для localStorage
        const today = new Date().toISOString().split('T')[0];
        const userSuffix = workDetailCurrentUser ? `_user_${workDetailCurrentUser.id}` : '';
        const storageKey = `viewed_work_${workId}${userSuffix}_${today}`;
        
        // Проверяем, не смотрел ли уже пользователь эту работу сегодня
        const hasViewed = localStorage.getItem(storageKey);
        
        if (!hasViewed) {
            // Увеличиваем счётчик в БД
            const { error: updateError } = await supabase
                .from('works')
                .update({ views_count: (work.views_count || 0) + 1 })
                .eq('id', workId);
            
            if (!updateError) {
                // Сохраняем отметку, что просмотр засчитан
                localStorage.setItem(storageKey, 'true');
                
                // Обновляем отображение на странице
                const viewsCountSpan = document.getElementById('viewsCount');
                if (viewsCountSpan) {
                    viewsCountSpan.textContent = (work.views_count || 0) + 1;
                }
            }
        }
        
    } catch (error) {
        console.error('Ошибка загрузки работы:', error);
        container.innerHTML = `<div class="error-message" style="text-align: center; padding: 60px;">
            <i class="fas fa-exclamation-triangle" style="font-size: 48px; color: #7D2826;"></i>
            <h2>Ошибка загрузки</h2>
            <p>${error.message}</p>
            <a href="index.html" class="btn-primary" style="display: inline-block; margin-top: 20px;">Вернуться на главную</a>
        </div>`;
    }
}

// Функция для увеличения счётчика просмотров (один раз за сессию)
async function incrementViewCount(workId, user) {
    // Создаём уникальный ключ для localStorage
    const storageKey = `viewed_work_${workId}`;
    
    // Если пользователь авторизован, добавляем его ID в ключ
    const userKey = user ? `_user_${user.id}` : '';
    const finalKey = storageKey + userKey;
    
    // Проверяем, смотрел ли уже этот пользователь данную работу
    const hasViewed = localStorage.getItem(finalKey);
    
    if (hasViewed) {
        console.log('Просмотр уже засчитан для этой работы');
        return; // Уже считали просмотр
    }
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Получаем текущее количество просмотров
        const { data: work, error: getError } = await supabase
            .from('works')
            .select('views_count')
            .eq('id', workId)
            .single();
        
        if (getError) throw getError;
        
        // Увеличиваем счётчик
        const { error: updateError } = await supabase
            .from('works')
            .update({ views_count: (work.views_count || 0) + 1 })
            .eq('id', workId);
        
        if (updateError) throw updateError;
        
        // Сохраняем отметку, что просмотр засчитан
        localStorage.setItem(finalKey, 'true');
        
        // Обновляем отображение на странице
        const viewsCountSpan = document.getElementById('viewsCount');
        if (viewsCountSpan) {
            viewsCountSpan.textContent = (work.views_count || 0) + 1;
        }
        
        console.log('Просмотр засчитан');
        
    } catch (error) {
        console.error('Ошибка при обновлении просмотров:', error);
    }
}

// Рендер работы
function renderWork(work) {
    const container = document.getElementById('workDetailContainer');
    if (!container) return;
    
    const author = work.author || {};
    const authorName = author.full_name || author.username || 'Пользователь';
    const authorAvatar = author.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=64&bold=true&name=${encodeURIComponent(authorName)}`;
    
    const date = new Date(work.created_at);
    const formattedDate = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
    
    // Получаем изображения из галереи
    const galleryImages = work.work_images || [];
    const allImages = [work.cover_image_url, ...galleryImages.map(img => img.image_url)].filter(Boolean);
    
    container.innerHTML = `
        <div class="work-detail-header">
            <h1 class="work-detail-title">${escapeHtml(work.title)}</h1>
            <div class="work-detail-meta">
                <span class="meta-item"><i class="fas fa-calendar"></i> ${formattedDate}</span>
                <span class="meta-item"><i class="fas fa-tag"></i> ${getCategoryName(work.category)}</span>
                ${work.url ? `<span class="meta-item"><i class="fas fa-link"></i> <a href="${work.url}" target="_blank">Проект онлайн</a></span>` : ''}
                ${work.behance ? `<span class="meta-item"><i class="fab fa-behance"></i> <a href="${work.behance}" target="_blank">Behance</a></span>` : ''}
            </div>
        </div>
        
        <div class="author-card">
            <a href="profile.html?id=${work.user_id}" style="text-decoration: none;">
                <div class="author-avatar-large">
                    <img src="${authorAvatar}" alt="${authorName}">
                </div>
            </a>
            <div class="author-info">
                <a href="profile.html?id=${work.user_id}" style="text-decoration: none; color: inherit;">
                    <h3>${escapeHtml(authorName)}</h3>
                </a>
                <p>${escapeHtml(author.bio || '')}</p>
            </div>
            ${workDetailCurrentUser && workDetailCurrentUser.id !== work.user_id ? `<button class="btn-outline follow-author-btn" id="followBtn" data-author-id="${work.user_id}">Подписаться</button>` : ''}
        </div>
        
        <div class="work-gallery" id="workGallery">
            <div class="main-image">
                <img id="mainImage" src="${allImages[0] || 'https://placehold.co/1200x800/8A8861/FFFDF6?text=No+Image'}" alt="${escapeHtml(work.title)}">
            </div>
            ${allImages.length > 1 ? `
                <div class="thumbnail-grid" id="thumbnailGrid">
                    ${allImages.map((img, idx) => `
                        <div class="thumbnail ${idx === 0 ? 'active' : ''}" data-image="${img}">
                            <img src="${img}" alt="Thumbnail ${idx + 1}">
                        </div>
                    `).join('')}
                </div>
            ` : ''}
        </div>
        
        <div class="work-stats">
            <div class="stat-block">
                <div class="stat-number" id="likesCount">${work.likes_count || 0}</div>
                <div class="stat-label">лайков</div>
            </div>
            <div class="stat-block">
                <div class="stat-number" id="viewsCount">${work.views_count || 0}</div>
                <div class="stat-label">просмотров</div>
            </div>
            <div class="stat-block">
                <button class="like-btn" id="likeBtn">
                    <i class="fas fa-heart"></i> Нравится
                </button>
            </div>
        </div>
        
        <div class="work-details">
            <div class="work-description">
                <h2>Описание</h2>
                <p>${escapeHtml(work.description || '')}</p>
            </div>
            <div class="work-tech">
                <h2>Инструменты</h2>
                <div class="tech-tags">
                    ${(work.tools || []).map(tool => `<span class="tech-tag">${escapeHtml(tool)}</span>`).join('')}
                </div>
                <h2>Теги</h2>
                <div class="tech-tags">
                    ${(work.tags || []).map(tag => `<span class="tech-tag">#${escapeHtml(tag)}</span>`).join('')}
                </div>
            </div>
        </div>
        
        <div class="comments-section">
            <h2 class="comments-title">Комментарии (<span id="commentsCount">0</span>)</h2>
            ${workDetailCurrentUser ? `
                <div class="comment-form">
                    <textarea id="commentText" rows="3" placeholder="Поделитесь своим мнением о работе..."></textarea>
                    <button class="comment-submit" id="submitComment">Отправить</button>
                </div>
            ` : '<p style="text-align: center; color: #8A8861; padding: 20px;">Войдите, чтобы оставить комментарий</p>'}
            <div class="comments-list" id="commentsList"></div>
        </div>
    `;
    
    // Инициализация галереи
    if (allImages.length > 1) {
        document.querySelectorAll('.thumbnail').forEach(thumb => {
            thumb.addEventListener('click', () => {
                const newImage = thumb.getAttribute('data-image');
                document.getElementById('mainImage').src = newImage;
                document.querySelectorAll('.thumbnail').forEach(t => t.classList.remove('active'));
                thumb.classList.add('active');
            });
        });
    }
    
    // Кнопка лайка
    const likeBtn = document.getElementById('likeBtn');
    if (likeBtn) {
        likeBtn.addEventListener('click', handleLike);
    }
    
    // Кнопка подписки
    const followBtn = document.getElementById('followBtn');
    if (followBtn) {
        followBtn.addEventListener('click', handleFollow);
    }
    
    // Кнопка комментария
    const submitComment = document.getElementById('submitComment');
    if (submitComment) {
        submitComment.addEventListener('click', handleAddComment);
    }
}

// Загрузка комментариев
async function loadComments() {
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Простой запрос без JOIN
        const { data: comments, error } = await supabase
            .from('comments')
            .select('*')
            .eq('work_id', workId)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const commentsCount = document.getElementById('commentsCount');
        if (commentsCount) commentsCount.textContent = comments?.length || 0;
        
        // Загружаем авторов комментариев отдельно
        if (comments && comments.length > 0) {
            const userIds = [...new Set(comments.map(c => c.user_id))];
            
            const { data: profiles } = await supabase
                .from('profiles')
                .select('id, username, full_name, avatar_url')
                .in('id', userIds);
            
            const profileMap = {};
            if (profiles) {
                profiles.forEach(p => { profileMap[p.id] = p; });
            }
            
            // Добавляем данные авторов к комментариям
            const commentsWithAuthors = comments.map(c => ({
                ...c,
                profiles: profileMap[c.user_id] || { full_name: 'Пользователь', username: 'user' }
            }));
            
            renderComments(commentsWithAuthors);
        } else {
            renderComments([]);
        }
        
    } catch (error) {
        console.error('Ошибка загрузки комментариев:', error);
        renderComments([]);
    }
}

function renderComments(comments) {
    const container = document.getElementById('commentsList');
    if (!container) return;
    
    if (comments.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #8A8861;">Пока нет комментариев. Будьте первым!</p>';
        return;
    }
    
    container.innerHTML = comments.map(comment => {
        const author = comment.profiles || {};
        const authorName = author.full_name || author.username || 'Пользователь';
        const authorAvatar = author.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=40&bold=true&name=${encodeURIComponent(authorName)}`;
        const date = new Date(comment.created_at);
        const formattedDate = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
        
        return `
            <div class="comment-item">
                <div class="comment-avatar">
                    <img src="${authorAvatar}" alt="${authorName}">
                </div>
                <div class="comment-content">
                <div class="comment-author">
                    <a href="profile.html?id=${comment.user_id}" style="text-decoration: none; color: #2c2b26;">
                        ${escapeHtml(authorName)}
                    </a>
                    <span class="comment-date">${formattedDate}</span>
                </div>
                    <div class="comment-text">${escapeHtml(comment.content)}</div>
                </div>
            </div>
        `;
    }).join('');
}

// Обработчик лайка
async function handleLike() {
    if (!workDetailCurrentUser) {
        alert('Войдите, чтобы поставить лайк');
        window.location.href = 'auth.html';
        return;
    }
    
    const likeBtn = document.getElementById('likeBtn');
    const likesCountSpan = document.getElementById('likesCount');
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Проверяем, есть ли уже лайк
        const { data: existingLike } = await supabase
            .from('likes')
            .select('id')
            .eq('user_id', workDetailCurrentUser.id)
            .eq('work_id', workId)
            .maybeSingle();
        
        if (existingLike) {
            // Убираем лайк
            await supabase
                .from('likes')
                .delete()
                .eq('id', existingLike.id);
            
            updateLikeButtonState(false);
            likesCountSpan.textContent = parseInt(likesCountSpan.textContent) - 1;
        } else {
            // Добавляем лайк
            await supabase
                .from('likes')
                .insert({ user_id: workDetailCurrentUser.id, work_id: workId });
            
            updateLikeButtonState(true);
            likesCountSpan.textContent = parseInt(likesCountSpan.textContent) + 1;
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка. Попробуйте позже.');
    }
}

function updateLikeButtonState(isLiked) {
    const likeBtn = document.getElementById('likeBtn');
    if (likeBtn) {
        if (isLiked) {
            likeBtn.classList.add('liked');
        } else {
            likeBtn.classList.remove('liked');
        }
    }
}

// Обработчик подписки
async function handleFollow() {
    if (!workDetailCurrentUser) {
        alert('Войдите, чтобы подписаться');
        window.location.href = 'auth.html';
        return;
    }
    
    const followBtn = document.getElementById('followBtn');
    const authorId = parseInt(followBtn?.getAttribute('data-author-id'));
    
    if (workDetailCurrentUser.id === authorId) {
        alert('Нельзя подписаться на себя');
        return;
    }
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Проверяем, подписан ли уже
        const { data: existingFollow } = await supabase
            .from('follows')
            .select('id')
            .eq('follower_id', workDetailCurrentUser.id)
            .eq('following_id', authorId)
            .maybeSingle();
        
        if (existingFollow) {
            // Отписываемся
            await supabase
                .from('follows')
                .delete()
                .eq('id', existingFollow.id);
            
            followBtn.textContent = 'Подписаться';
            followBtn.style.backgroundColor = '';
            followBtn.style.borderColor = '';
            followBtn.style.color = '';
        } else {
            // Подписываемся
            await supabase
                .from('follows')
                .insert({ follower_id: workDetailCurrentUser.id, following_id: authorId });
            
            followBtn.textContent = '✓ Подписан';
            followBtn.style.backgroundColor = '#8A8861';
            followBtn.style.borderColor = '#8A8861';
            followBtn.style.color = 'white';
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка');
    }
}

// Добавление комментария
async function handleAddComment() {
    const commentText = document.getElementById('commentText')?.value.trim();
    
    if (!commentText) {
        alert('Напишите комментарий');
        return;
    }
    
    if (!workDetailCurrentUser) {
        alert('Войдите, чтобы оставить комментарий');
        window.location.href = 'auth.html';
        return;
    }
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        // Добавляем комментарий
        const { error } = await supabase
            .from('comments')
            .insert({
                work_id: workId,
                user_id: workDetailCurrentUser.id,
                content: commentText
            });
        
        if (error) throw error;
        
        // Перезагружаем комментарии
        await loadComments();
        
        // Очищаем поле
        document.getElementById('commentText').value = '';
        
    } catch (error) {
        console.error('Ошибка добавления комментария:', error);
        alert('Не удалось добавить комментарий: ' + error.message);
    }
}

function getCategoryName(category) {
    const categories = {
        'ui-ux': 'UI/UX Design',
        '3d': '3D Моделирование',
        'graphic': 'Графический дизайн',
        'motion': 'Motion дизайн',
        'ai': 'AI Арт'
    };
    return categories[category] || category;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Инициализация
(async () => {
    try {
        // Ждём загрузку Supabase клиента
        await waitForSupabase();
        
        // Получаем текущего пользователя
        if (window.supabaseClient) {
            workDetailCurrentUser = await window.supabaseClient.getCurrentUser();
        }
        await loadWork();
    } catch (error) {
        console.error('Ошибка инициализации:', error);
    }
})();