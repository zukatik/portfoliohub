// ============================================
// СТРАНИЦА РАБОТОДАТЕЛЯМ
// ============================================

let allDesigners = [];
let currentFilterEmployers = "all";
let employersCurrentUser = null;  // Переименовано чтобы избежать конфликта

// Загрузка всех дизайнеров
async function loadDesigners() {
    const grid = document.getElementById('designersGrid');
    if (grid) {
        grid.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-pulse"></i> Загрузка специалистов...</div>';
    }
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        let query = supabase
            .from('profiles')
            .select('*')
            .order('created_at', { ascending: false });
        
        const { data: designers, error } = await query;
        
        if (error) throw error;
        
        allDesigners = designers || [];
        
        for (const designer of allDesigners) {
            const { count: worksCount } = await supabase
                .from('works')
                .select('id', { count: 'exact' })
                .eq('user_id', designer.id)
                .eq('is_private', false);
            
            designer.works_count = worksCount || 0;
        }
        
        updateStats();
        renderDesigners();
        
    } catch (error) {
        console.error('Ошибка загрузки дизайнеров:', error);
        if (grid) {
            grid.innerHTML = '<div class="error-message" style="text-align: center; padding: 40px;">Ошибка загрузки специалистов</div>';
        }
    }
}

function updateStats() {
    const totalDesigners = allDesigners.length;
    const totalWorks = allDesigners.reduce((sum, d) => sum + (d.works_count || 0), 0);
    
    const totalDesignersSpan = document.getElementById('totalDesigners');
    const totalWorksSpan = document.getElementById('totalWorks');
    
    if (totalDesignersSpan) totalDesignersSpan.textContent = totalDesigners;
    if (totalWorksSpan) totalWorksSpan.textContent = totalWorks;
    
    loadVacanciesCount();
}

async function loadVacanciesCount() {
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        const { count, error } = await supabase
            .from('vacancies')
            .select('id', { count: 'exact' })
            .eq('is_active', true);
        
        if (!error) {
            const totalVacanciesSpan = document.getElementById('totalVacancies');
            if (totalVacanciesSpan) totalVacanciesSpan.textContent = count || 0;
        }
    } catch (error) {
        console.error('Ошибка загрузки вакансий:', error);
    }
}

function renderDesigners() {
    const grid = document.getElementById('designersGrid');
    if (!grid) return;
    
    let filtered = [...allDesigners];
    
    if (currentFilterEmployers !== 'all') {
        filtered = filtered.filter(d => d.profession === currentFilterEmployers);
    }
    
    if (filtered.length === 0) {
        grid.innerHTML = '<div class="empty-state" style="text-align: center; padding: 60px;"><i class="fas fa-users"></i><p>Нет специалистов в этой категории</p></div>';
        return;
    }
    
    grid.innerHTML = filtered.map(designer => {
        const name = designer.full_name || designer.username || 'Пользователь';
        const avatar = designer.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=80&bold=true&name=${encodeURIComponent(name)}`;
        const tools = designer.tools || [];
        const professionName = getProfessionName(designer.profession);
        
        return `
            <div class="designer-card" data-id="${designer.id}">
                <div class="designer-cover"></div>
                <div class="designer-avatar">
                    <img src="${avatar}" alt="${name}">
                </div>
                <div class="designer-info">
                    <h3 class="designer-name">${escapeHtmlEmployers(name)}</h3>
                    <span class="designer-profession">${professionName}</span>
                    <p class="designer-bio">${escapeHtmlEmployers(designer.bio || 'Пока ничего не рассказал о себе')}</p>
                    <div class="designer-tools">
                        ${tools.slice(0, 4).map(tool => `<span class="tool-badge">${escapeHtmlEmployers(tool)}</span>`).join('')}
                        ${tools.length > 4 ? `<span class="tool-badge">+${tools.length - 4}</span>` : ''}
                    </div>
                    <div class="designer-stats">
                        <span><i class="fas fa-images"></i> ${designer.works_count || 0} работ</span>
                        <span><i class="fas fa-map-marker-alt"></i> ${escapeHtmlEmployers(designer.location || 'Локация не указана')}</span>
                    </div>
                    <div class="designer-actions">
                        <button class="btn-contact" onclick="contactDesigner('${designer.id}')">📩 Связаться</button>
                        <button class="btn-portfolio" onclick="showPortfolio('${designer.id}')">📂 Портфолио</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function getProfessionName(profession) {
    const professions = {
        'ui-ux': 'UI/UX Дизайнер',
        '3d': '3D Моделлер',
        'graphic': 'Графический дизайнер',
        'motion': 'Motion дизайнер',
        'ai': 'AI художник'
    };
    return professions[profession] || 'Дизайнер';
}

window.showPortfolio = async function(userId) {
    const modal = document.getElementById('portfolioModal');
    const content = document.getElementById('portfolioContent');
    
    if (!modal || !content) return;
    
    content.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-pulse"></i> Загрузка портфолио...</div>';
    modal.style.display = 'flex';
    
    try {
        const supabase = window.supabaseClient.getSupabaseClient();
        
        const { data: works, error } = await supabase
            .from('works')
            .select('*')
            .eq('user_id', userId)
            .eq('is_private', false)
            .order('created_at', { ascending: false });
        
        if (error) throw error;
        
        const designer = allDesigners.find(d => d.id === userId);
        const name = designer?.full_name || designer?.username || 'Пользователь';
        
        if (!works || works.length === 0) {
            content.innerHTML = `
                <h2>Портфолио ${escapeHtmlEmployers(name)}</h2>
                <p style="text-align: center; color: #8A8861; padding: 40px;">Пока нет опубликованных работ</p>
            `;
            return;
        }
        
        content.innerHTML = `
            <h2>Портфолио ${escapeHtmlEmployers(name)}</h2>
            <p>${works.length} ${getDeclension(works.length, 'работа', 'работы', 'работ')}</p>
            <div class="portfolio-works">
                ${works.map(work => `
                    <div class="portfolio-work-card" onclick="window.location.href='work-detail.html?id=${work.id}'">
                        <img src="${work.cover_image_url || 'https://placehold.co/300x200/8A8861/FFFDF6?text=No+Image'}" alt="${escapeHtmlEmployers(work.title)}">
                        <div class="work-title">${escapeHtmlEmployers(work.title)}</div>
                    </div>
                `).join('')}
            </div>
        `;
        
    } catch (error) {
        console.error('Ошибка загрузки портфолио:', error);
        content.innerHTML = '<p style="color: #7D2826;">Ошибка загрузки портфолио</p>';
    }
};

window.contactDesigner = function(userId) {
    if (!employersCurrentUser) {
        alert('Войдите, чтобы связаться с дизайнером');
        window.location.href = 'auth.html';
        return;
    }
    alert('Функция связи будет доступна в ближайшее время');
};

// Фильтры
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilterEmployers = btn.getAttribute('data-filter');
        renderDesigners();
    });
});

// Поиск
const searchInput = document.getElementById('searchDesigners');
if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        if (searchTimeout) clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            const query = e.target.value.toLowerCase();
            if (!query) {
                renderDesigners();
            } else {
                const filtered = allDesigners.filter(d => {
                    const name = (d.full_name || d.username || '').toLowerCase();
                    const bio = (d.bio || '').toLowerCase();
                    const tools = (d.tools || []).join(' ').toLowerCase();
                    return name.includes(query) || bio.includes(query) || tools.includes(query);
                });
                const grid = document.getElementById('designersGrid');
                if (grid) {
                    if (filtered.length === 0) {
                        grid.innerHTML = '<div class="empty-state" style="text-align: center; padding: 60px;"><p>Ничего не найдено</p></div>';
                    } else {
                        grid.innerHTML = filtered.map(designer => renderDesignerCard(designer)).join('');
                    }
                }
            }
        }, 300);
    });
}

function renderDesignerCard(designer) {
    const name = designer.full_name || designer.username || 'Пользователь';
    const avatar = designer.avatar_url || `https://ui-avatars.com/api/?background=343724&color=fff&size=80&bold=true&name=${encodeURIComponent(name)}`;
    const tools = designer.tools || [];
    const professionName = getProfessionName(designer.profession);
    
    return `
        <div class="designer-card" data-id="${designer.id}">
            <div class="designer-cover"></div>
            <div class="designer-avatar">
                <img src="${avatar}" alt="${name}">
            </div>
            <div class="designer-info">
                <h3 class="designer-name">${escapeHtmlEmployers(name)}</h3>
                <span class="designer-profession">${professionName}</span>
                <p class="designer-bio">${escapeHtmlEmployers(designer.bio || 'Пока ничего не рассказал о себе')}</p>
                <div class="designer-tools">
                    ${tools.slice(0, 4).map(tool => `<span class="tool-badge">${escapeHtmlEmployers(tool)}</span>`).join('')}
                    ${tools.length > 4 ? `<span class="tool-badge">+${tools.length - 4}</span>` : ''}
                </div>
                <div class="designer-stats">
                    <span><i class="fas fa-images"></i> ${designer.works_count || 0} работ</span>
                    <span><i class="fas fa-map-marker-alt"></i> ${escapeHtmlEmployers(designer.location || 'Локация не указана')}</span>
                </div>
                <div class="designer-actions">
                    <button class="btn-contact" onclick="contactDesigner('${designer.id}')">📩 Связаться</button>
                    <button class="btn-portfolio" onclick="showPortfolio('${designer.id}')">📂 Портфолио</button>
                </div>
            </div>
        </div>
    `;
}

function escapeHtmlEmployers(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getDeclension(n, one, two, five) {
    n = Math.abs(n) % 100;
    if (n >= 5 && n <= 20) return five;
    n %= 10;
    if (n === 1) return one;
    if (n >= 2 && n <= 4) return two;
    return five;
}

const modalEmployers = document.getElementById('portfolioModal');
const closeBtnEmployers = document.querySelector('.modal-close');

closeBtnEmployers?.addEventListener('click', () => {
    if (modalEmployers) modalEmployers.style.display = 'none';
});

window.addEventListener('click', (e) => {
    if (e.target === modalEmployers) {
        modalEmployers.style.display = 'none';
    }
});

// Инициализация
(async () => {
    if (window.supabaseClient) {
        employersCurrentUser = await window.supabaseClient.getCurrentUser();
        await loadDesigners();
    }
})();