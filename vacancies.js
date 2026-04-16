// ============================================
// СТРАНИЦА ВАКАНСИЙ
// ============================================

let currentFilter = "all";
let currentSort = "recommended";
let allVacancies = [];

async function loadVacancies() {
    const container = document.getElementById('vacanciesList');
    if (container) {
        container.innerHTML = '<div class="loading-spinner"><i class="fas fa-spinner fa-pulse"></i> Загрузка вакансий...</div>';
    }
    
    try {
        const filters = {};
        if (currentFilter !== "all") {
            filters.category = currentFilter;
        }
        
        const vacancies = await window.supabaseClient.getVacancies(filters);
        allVacancies = vacancies;
        renderVacancies();
    } catch (error) {
        console.error('Ошибка загрузки вакансий:', error);
        if (container) {
            container.innerHTML = '<div class="error-message" style="text-align: center; padding: 40px;">Ошибка загрузки вакансий</div>';
        }
    }
}

function renderVacancies() {
    const container = document.getElementById('vacanciesList');
    if (!container) return;
    
    let filtered = [...allVacancies];
    
    if (currentSort === "latest") {
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    } else if (currentSort === "salary") {
        filtered.sort((a, b) => {
            const getSalary = (str) => {
                const match = str?.match(/(\d+)/);
                return match ? parseInt(match[0]) : 0;
            };
            return getSalary(b.salary) - getSalary(a.salary);
        });
    }
    
    if (filtered.length === 0) {
        container.innerHTML = '<div class="empty-state" style="text-align: center; padding: 60px;"><i class="fas fa-briefcase"></i><p>Нет вакансий в этой категории</p></div>';
        return;
    }
    
    container.innerHTML = filtered.map(vac => {
        const author = vac.profiles || {};
        const companyName = author.full_name || author.username || 'Компания';
        
        return `
            <div class="vacancy-card">
                <div class="vacancy-header">
                    <h3 class="vacancy-title">${escapeHtml(vac.title)}</h3>
                    <div class="watching-badge">
                        <i class="fas fa-eye"></i>
                        <span>Сейчас смотрят ${vac.views_count || 0} человек</span>
                    </div>
                </div>
                ${vac.salary ? `<div class="salary">${escapeHtml(vac.salary)}</div>` : ''}
                <div class="experience-company">
                    <span class="experience">${escapeHtml(vac.experience || 'Опыт не указан')}</span>
                    <span class="company">${escapeHtml(companyName)}</span>
                </div>
                <div class="location"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(vac.location || 'Локация не указана')}</div>
                <div class="vacancy-actions">
                    <button class="btn-outline" onclick="quickApply(${vac.id})">Отклик без резюме</button>
                    <button class="btn-primary" onclick="applyToVacancy(${vac.id})">Откликнуться</button>
                </div>
            </div>
        `;
    }).join('');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

window.quickApply = function(vacancyId) {
    alert('Функция быстрого отклика будет доступна позже');
};

window.applyToVacancy = function(vacancyId) {
    alert('Функция отклика будет доступна позже');
};

// Фильтры
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentFilter = btn.getAttribute('data-filter');
        await loadVacancies();
    });
});

// Сортировка
const sortSelect = document.getElementById('sort-select');
if (sortSelect) {
    sortSelect.addEventListener('change', (e) => {
        currentSort = e.target.value;
        renderVacancies();
    });
}

// Поиск
const searchInput = document.querySelector('.search-bar input');
if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        if (searchTimeout) clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            const query = e.target.value.toLowerCase();
            if (!query) {
                loadVacancies();
            } else {
                const filtered = allVacancies.filter(v => 
                    v.title.toLowerCase().includes(query) ||
                    v.description?.toLowerCase().includes(query)
                );
                const container = document.getElementById('vacanciesList');
                if (container) {
                    container.innerHTML = filtered.map(v => renderVacancyCard(v)).join('');
                }
            }
        }, 300);
    });
}

function renderVacancyCard(vac) {
    const author = vac.profiles || {};
    const companyName = author.full_name || author.username || 'Компания';
    
    return `
        <div class="vacancy-card">
            <div class="vacancy-header">
                <h3 class="vacancy-title">${escapeHtml(vac.title)}</h3>
                <div class="watching-badge">
                    <i class="fas fa-eye"></i>
                    <span>Сейчас смотрят ${vac.views_count || 0} человек</span>
                </div>
            </div>
            ${vac.salary ? `<div class="salary">${escapeHtml(vac.salary)}</div>` : ''}
            <div class="experience-company">
                <span class="experience">${escapeHtml(vac.experience || 'Опыт не указан')}</span>
                <span class="company">${escapeHtml(companyName)}</span>
            </div>
            <div class="location"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(vac.location || 'Локация не указана')}</div>
            <div class="vacancy-actions">
                <button class="btn-outline" onclick="quickApply(${vac.id})">Отклик без резюме</button>
                <button class="btn-primary" onclick="applyToVacancy(${vac.id})">Откликнуться</button>
            </div>
        </div>
    `;
}

// Инициализация
loadVacancies();