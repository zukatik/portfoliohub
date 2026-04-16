// ============================================
// СТРАНИЦА НАНЯТЬ (СОЗДАНИЕ ВАКАНСИЙ)
// ============================================

let myVacancies = [];

async function loadMyVacancies() {
    const currentUser = await window.supabaseClient.getCurrentUser();
    if (!currentUser) {
        window.location.href = 'auth.html';
        return;
    }
    
    try {
        const vacancies = await window.supabaseClient.getUserVacancies(currentUser.id);
        myVacancies = vacancies;
        renderMyVacancies();
    } catch (error) {
        console.error('Ошибка загрузки вакансий:', error);
    }
}

function renderMyVacancies() {
    const container = document.getElementById('myVacanciesList');
    if (!container) return;
    
    const activeVacancies = myVacancies.filter(v => v.is_active);
    
    if (activeVacancies.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-briefcase"></i>
                <p>У вас пока нет активных вакансий</p>
                <button class="btn-primary" onclick="document.querySelector('.hire-tab[data-tab="create"]').click()">➕ Создать первую вакансию</button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = activeVacancies.map(vac => `
        <div class="my-vacancy-card" data-id="${vac.id}">
            <div class="my-vacancy-info">
                <div class="my-vacancy-title">${escapeHtml(vac.title)}</div>
                <div class="my-vacancy-meta">
                    <span><i class="fas fa-map-marker-alt"></i> ${escapeHtml(vac.location || 'Не указано')}</span>
                    <span><i class="fas fa-ruble-sign"></i> ${escapeHtml(vac.salary || 'Не указана')}</span>
                    <span><i class="fas fa-chart-line"></i> ${escapeHtml(vac.experience || 'Без опыта')}</span>
                    <span class="my-vacancy-status status-active">● Активна</span>
                </div>
            </div>
            <div class="my-vacancy-actions">
                <button onclick="closeVacancy(${vac.id})" title="Закрыть вакансию">
                    <i class="fas fa-times-circle"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// Создание новой вакансии
document.getElementById('create-vacancy-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const currentUser = await window.supabaseClient.getCurrentUser();
    if (!currentUser) {
        alert('Войдите, чтобы создать вакансию');
        window.location.href = 'auth.html';
        return;
    }
    
    const title = document.getElementById('position').value.trim();
    const description = document.getElementById('description').value.trim();
    const salary = document.getElementById('salary').value.trim();
    const experience = document.getElementById('experience').value;
    const category = document.getElementById('category').value;
    const location = document.getElementById('location').value.trim();
    
    if (!title || !description) {
        alert('Пожалуйста, заполните название и описание вакансии');
        return;
    }
    
    try {
        const submitBtn = e.target.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Публикация...';
        submitBtn.disabled = true;
        
        await window.supabaseClient.createVacancy({
            title,
            description,
            salary: salary || null,
            experience: experience || null,
            category: category !== 'all' ? category : null,
            location: location || null
        });
        
        alert('Вакансия успешно опубликована!');
        e.target.reset();
        
        // Переключаемся на вкладку "Мои вакансии"
        const myTab = document.querySelector('.hire-tab[data-tab="my"]');
        if (myTab) myTab.click();
        
        await loadMyVacancies();
        
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
        
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Ошибка публикации: ' + error.message);
        
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.textContent = 'Опубликовать';
        submitBtn.disabled = false;
    }
});

// Закрытие вакансии
window.closeVacancy = async function(id) {
    if (confirm('Вы уверены, что хотите закрыть эту вакансию?')) {
        try {
            await window.supabaseClient.closeVacancy(id);
            await loadMyVacancies();
            alert('Вакансия закрыта');
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Не удалось закрыть вакансию');
        }
    }
};

// Переключение вкладок
document.querySelectorAll('.hire-tab').forEach(tab => {
    tab.addEventListener('click', async () => {
        const tabId = tab.getAttribute('data-tab');
        
        document.querySelectorAll('.hire-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        document.querySelectorAll('.hire-tab-content').forEach(content => {
            content.classList.remove('active');
        });
        
        document.getElementById(`${tabId}-tab`).classList.add('active');
        
        if (tabId === 'my') {
            await loadMyVacancies();
        }
    });
});

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Инициализация
(async () => {
    const currentUser = await window.supabaseClient.getCurrentUser();
    if (!currentUser && !window.location.pathname.includes('auth.html')) {
        // Не перенаправляем, просто показываем что нужно войти
        const createForm = document.getElementById('create-vacancy-form');
        if (createForm) {
            createForm.innerHTML = '<div class="empty-state" style="text-align: center; padding: 40px;"><p>Войдите, чтобы создать вакансию</p><a href="auth.html" class="btn-primary">Войти</a></div>';
        }
    }
})();