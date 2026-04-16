// ============================================
// ДОБАВЛЕНИЕ РАБОТЫ
// ============================================

let coverFile = null;
let galleryFiles = [];

// Элементы DOM
const coverUploadArea = document.getElementById('coverUploadArea');
const coverInput = document.getElementById('cover-image');
const coverPreview = document.getElementById('coverPreview');
const coverPreviewImg = document.getElementById('coverPreviewImg');
const removeCoverBtn = document.getElementById('removeCoverBtn');

const galleryUploadArea = document.getElementById('galleryUploadArea');
const galleryInput = document.getElementById('gallery-images');
const galleryPreview = document.getElementById('galleryPreview');

// Загрузка обложки
coverUploadArea?.addEventListener('click', () => coverInput.click());
coverUploadArea?.addEventListener('dragover', (e) => {
    e.preventDefault();
    coverUploadArea.style.borderColor = '#7D2826';
});
coverUploadArea?.addEventListener('dragleave', () => {
    coverUploadArea.style.borderColor = '#d4d2c6';
});
coverUploadArea?.addEventListener('drop', (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        handleCoverFile(file);
    }
    coverUploadArea.style.borderColor = '#d4d2c6';
});

coverInput?.addEventListener('change', (e) => {
    if (e.target.files[0]) {
        handleCoverFile(e.target.files[0]);
    }
});

function handleCoverFile(file) {
    coverFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        coverPreviewImg.src = e.target.result;
        coverPreview.style.display = 'block';
        document.querySelector('#coverUploadArea .upload-content').style.display = 'none';
    };
    reader.readAsDataURL(file);
}

removeCoverBtn?.addEventListener('click', () => {
    coverFile = null;
    coverInput.value = '';
    coverPreview.style.display = 'none';
    document.querySelector('#coverUploadArea .upload-content').style.display = 'block';
});

// Загрузка галереи
galleryUploadArea?.addEventListener('click', () => galleryInput.click());
galleryUploadArea?.addEventListener('dragover', (e) => {
    e.preventDefault();
    galleryUploadArea.style.borderColor = '#7D2826';
});
galleryUploadArea?.addEventListener('dragleave', () => {
    galleryUploadArea.style.borderColor = '#d4d2c6';
});
galleryUploadArea?.addEventListener('drop', (e) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
    files.forEach(file => handleGalleryFile(file));
    galleryUploadArea.style.borderColor = '#d4d2c6';
});

galleryInput?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => handleGalleryFile(file));
});

function handleGalleryFile(file) {
    galleryFiles.push(file);
    const reader = new FileReader();
    reader.onload = (e) => {
        const item = document.createElement('div');
        item.className = 'gallery-preview-item';
        item.innerHTML = `
            <img src="${e.target.result}" alt="Preview">
            <button type="button" class="remove-gallery-item"><i class="fas fa-times"></i></button>
        `;
        const removeBtn = item.querySelector('.remove-gallery-item');
        removeBtn.addEventListener('click', () => {
            const index = galleryFiles.indexOf(file);
            if (index > -1) galleryFiles.splice(index, 1);
            item.remove();
        });
        galleryPreview.appendChild(item);
    };
    reader.readAsDataURL(file);
}

// Отмена
document.getElementById('cancelBtn')?.addEventListener('click', () => {
    if (confirm('Вы уверены, что хотите отменить? Все введённые данные будут потеряны.')) {
        window.location.href = 'index.html';
    }
});

// Отправка формы
document.getElementById('addWorkForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    // Сбор данных
    const title = document.getElementById('work-title').value.trim();
    const description = document.getElementById('work-description').value.trim();
    const category = document.getElementById('work-category').value;
    const tools = document.getElementById('work-tools').value.trim();
    const tags = document.getElementById('work-tags').value.trim();
    const url = document.getElementById('work-url').value.trim();
    const behance = document.getElementById('work-behance').value.trim();
    const allowComments = document.getElementById('work-allow-comments')?.checked !== false;
    const isPrivate = document.getElementById('work-is-private')?.checked || false;
    
    // Валидация
    if (!title) {
        alert('Пожалуйста, введите название работы');
        return;
    }
    if (!description) {
        alert('Пожалуйста, введите описание работы');
        return;
    }
    if (!category) {
        alert('Пожалуйста, выберите категорию');
        return;
    }
    if (!coverFile) {
        alert('Пожалуйста, загрузите обложку работы');
        return;
    }
    
    // Проверка авторизации
    const currentUser = await window.supabaseClient.getCurrentUser();
    if (!currentUser) {
        alert('Войдите, чтобы опубликовать работу');
        window.location.href = 'auth.html';
        return;
    }
    
    try {
        // Показываем индикатор загрузки
        const submitBtn = document.querySelector('.btn-submit');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Публикация...';
        submitBtn.disabled = true;
        
        // 1. Загружаем обложку
        const coverUrl = await window.supabaseClient.uploadImage(coverFile, 'works', 'covers');
        
        // 2. Создаём работу в БД
        const work = await window.supabaseClient.createWork({
            title,
            description,
            category,
            coverImageUrl: coverUrl,
            tools: tools.split(',').map(t => t.trim()).filter(t => t),
            tags: tags.split(',').map(t => t.trim().toLowerCase()).filter(t => t),
            url: url || null,
            behance: behance || null,
            isPrivate,
            allowComments
        });
        
        // 3. Загружаем дополнительные изображения
        if (galleryFiles.length > 0) {
            const galleryUrls = await window.supabaseClient.uploadMultipleImages(galleryFiles, 'works', `works/${work.id}`);
            await window.supabaseClient.addWorkImages(work.id, galleryUrls);
        }
        
        alert('Работа успешно опубликована!');
        window.location.href = `work-detail.html?id=${work.id}`;
        
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Ошибка публикации: ' + error.message);
        
        const submitBtn = document.querySelector('.btn-submit');
        submitBtn.textContent = 'Опубликовать работу';
        submitBtn.disabled = false;
    }
});