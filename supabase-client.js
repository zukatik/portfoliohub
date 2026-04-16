// ============================================
// ПОДКЛЮЧЕНИЕ К SUPABASE
// ============================================

// ⭐⭐⭐ ЗАМЕНИТЕ ЭТИ ЗНАЧЕНИЯ НА ВАШИ ИЗ SUPABASE! ⭐⭐⭐
const SUPABASE_URL = 'https://jwwxbehnyiklmtcrnkmq.supabase.co';      // Вставьте ваш URL
const SUPABASE_ANON_KEY = 'sb_publishable_ndHwAUHoWZyVjkgANxiUvw_C-iM177I';               // Вставьте ваш anon public key

// Инициализация Supabase клиента с настройками для избежания конфликтов
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
        storage: localStorage
    }
});

// Текущий пользователь
let currentUser = null;

// ============================================
// АВТОРИЗАЦИЯ
// ============================================

async function signUp(email, password, userData) {
    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password,
        options: {
            data: {
                username: userData.username,
                full_name: userData.fullName,
                profession: userData.profession
            }
        }
    });
    
    if (error) throw error;
    return data;
}

async function signIn(email, password) {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
    });
    
    if (error) throw error;
    currentUser = data.user;
    return data;
}

async function uploadAvatar(file) {
    const url = await uploadImage(file, 'avatars', 'users');
    await updateAvatar(url);
    return url;
}

async function signOut() {
    try {
        // Очищаем специфичный ключ Supabase
        localStorage.removeItem('sb-jwwxbehnyiklmtcrnkmq-auth-token');
        
        // Также очищаем все возможные ключи сессии
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key && (key.includes('supabase') || key.includes('auth'))) {
                localStorage.removeItem(key);
            }
        }
        
        // Выходим из Supabase
        const { error } = await supabaseClient.auth.signOut();
        if (error) throw error;
        
        // Обнуляем текущего пользователя
        currentUser = null;
        
        return true;
    } catch (error) {
        console.error('Ошибка выхода:', error);
        throw error;
    }
}

async function getCurrentUser() {
    try {
        // Получаем сессию сначала
        const { data: { session }, error: sessionError } = await supabaseClient.auth.getSession();
        
        if (sessionError) {
            console.error('Session error:', sessionError);
            return null;
        }
        
        if (session?.user) {
            currentUser = session.user;
            return currentUser;
        }
        
        // Если нет сессии, пробуем получить пользователя
        const { data: { user }, error } = await supabaseClient.auth.getUser();
        
        if (error) {
            // Игнорируем ошибку блокировки
            if (error.message && error.message.includes('lock')) {
                console.log('Lock conflict ignored');
                return currentUser;
            }
            console.error('GetUser error:', error);
            return null;
        }
        
        currentUser = user;
        return user;
    } catch (e) {
        console.error('GetUser exception:', e);
        return null;
    }
}

function isAuthenticated() {
    return currentUser !== null;
}

// ============================================
// ПРОФИЛИ
// ============================================

async function getProfile(userId) {
    const { data, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
    
    if (error) throw error;
    return data;
}

async function updateProfile(profileData) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('profiles')
        .update({
            full_name: profileData.fullName,
            bio: profileData.bio,
            profession: profileData.profession,
            tools: profileData.tools,
            location: profileData.location,
            website: profileData.website,
            updated_at: new Date()
        })
        .eq('id', currentUser.id);
    
    if (error) throw error;
}

async function updateAvatar(avatarUrl) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('profiles')
        .update({
            avatar_url: avatarUrl,
            updated_at: new Date()
        })
        .eq('id', currentUser.id);
    
    if (error) throw error;
}

// ============================================
// РАБОТЫ (WORKS)
// ============================================

async function getWorks(filters = {}, page = 0, limit = 12) {
    try {
        let query = supabaseClient
            .from('works')
            .select('*')
            .eq('is_private', false)
            .order('created_at', { ascending: false })
            .range(page * limit, (page + 1) * limit - 1);
        
        if (filters.category && filters.category !== 'all') {
            query = query.eq('category', filters.category);
        }
        
        const { data, error } = await query;
        
        if (error) {
            console.error('getWorks error:', error);
            throw error;
        }
        
        return data || [];
    } catch (error) {
        console.error('getWorks exception:', error);
        return [];
    }
}

async function getWorkById(id) {
    const { data, error } = await supabaseClient
        .from('works')
        .select('*')
        .eq('id', id)
        .single();
    
    if (error) throw error;
    
    // Увеличиваем счётчик просмотров (фоново, не ждём)
    supabaseClient
        .from('works')
        .update({ views_count: (data.views_count || 0) + 1 })
        .eq('id', id)
        .then();
    
    return data;
}

async function createWork(workData) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { data: work, error: workError } = await supabaseClient
        .from('works')
        .insert({
            user_id: currentUser.id,
            title: workData.title,
            description: workData.description,
            category: workData.category,
            cover_image_url: workData.coverImageUrl,
            tools: workData.tools || [],
            tags: workData.tags || [],
            url: workData.url || null,
            behance: workData.behance || null,
            is_private: workData.isPrivate || false,
            allow_comments: workData.allowComments !== false
        })
        .select()
        .single();
    
    if (workError) throw workError;
    return work;
}

async function addWorkImages(workId, imageUrls) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const images = imageUrls.map((url, index) => ({
        work_id: workId,
        image_url: url,
        sort_order: index
    }));
    
    const { error } = await supabaseClient
        .from('work_images')
        .insert(images);
    
    if (error) throw error;
}

async function getUserWorks(userId) {
    const { data, error } = await supabaseClient
        .from('works')
        .select('*')
        .eq('user_id', userId)
        .eq('is_private', false)
        .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data;
}

// ============================================
// ЛАЙКИ
// ============================================

async function likeWork(workId) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('likes')
        .insert({
            user_id: currentUser.id,
            work_id: workId
        });
    
    if (error) throw error;
}

async function unlikeWork(workId) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('likes')
        .delete()
        .eq('user_id', currentUser.id)
        .eq('work_id', workId);
    
    if (error) throw error;
}

async function isWorkLiked(workId) {
    if (!currentUser) return false;
    
    const { data, error } = await supabaseClient
        .from('likes')
        .select('id')
        .eq('user_id', currentUser.id)
        .eq('work_id', workId)
        .maybeSingle();
    
    if (error && error.code !== 'PGRST116') throw error;
    return !!data;
}

// ============================================
// КОММЕНТАРИИ
// ============================================

async function getComments(workId) {
    const { data, error } = await supabaseClient
        .from('comments')
        .select('*')
        .eq('work_id', workId)
        .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data || [];
}

async function addComment(workId, content) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { data, error } = await supabaseClient
        .from('comments')
        .insert({
            work_id: workId,
            user_id: currentUser.id,
            content: content
        })
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

// ============================================
// ПОДПИСКИ
// ============================================

async function followUser(userId) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    if (currentUser.id === userId) throw new Error('Нельзя подписаться на себя');
    
    const { error } = await supabaseClient
        .from('follows')
        .insert({
            follower_id: currentUser.id,
            following_id: userId
        });
    
    if (error) throw error;
}

async function unfollowUser(userId) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('follows')
        .delete()
        .eq('follower_id', currentUser.id)
        .eq('following_id', userId);
    
    if (error) throw error;
}

async function isFollowing(userId) {
    if (!currentUser) return false;
    
    const { data, error } = await supabaseClient
        .from('follows')
        .select('id')
        .eq('follower_id', currentUser.id)
        .eq('following_id', userId)
        .maybeSingle();
    
    if (error && error.code !== 'PGRST116') throw error;
    return !!data;
}

async function getFollowersCount(userId) {
    const { count, error } = await supabaseClient
        .from('follows')
        .select('id', { count: 'exact', head: true })
        .eq('following_id', userId);
    
    if (error) throw error;
    return count;
}

// ============================================
// ВАКАНСИИ
// ============================================

async function getVacancies(filters = {}) {
    let query = supabaseClient
        .from('vacancies')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
    
    if (filters.category && filters.category !== 'all') {
        query = query.eq('category', filters.category);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
}

async function getUserVacancies(userId) {
    const { data, error } = await supabaseClient
        .from('vacancies')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
    
    if (error) throw error;
    return data || [];
}

async function createVacancy(vacancyData) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { data, error } = await supabaseClient
        .from('vacancies')
        .insert({
            user_id: currentUser.id,
            title: vacancyData.title,
            description: vacancyData.description,
            salary: vacancyData.salary,
            experience: vacancyData.experience,
            location: vacancyData.location,
            category: vacancyData.category,
            is_active: true
        })
        .select()
        .single();
    
    if (error) throw error;
    return data;
}

async function closeVacancy(vacancyId) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const { error } = await supabaseClient
        .from('vacancies')
        .update({ is_active: false })
        .eq('id', vacancyId)
        .eq('user_id', currentUser.id);
    
    if (error) throw error;
}

// ============================================
// ЗАГРУЗКА ФАЙЛОВ
// ============================================

async function uploadImage(file, bucket, folder = '') {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
    const filePath = folder ? `${folder}/${fileName}` : fileName;
    
    const { error } = await supabaseClient.storage
        .from(bucket)
        .upload(filePath, file);
    
    if (error) throw error;
    
    const { data: { publicUrl } } = supabaseClient.storage
        .from(bucket)
        .getPublicUrl(filePath);
    
    return publicUrl;
}

// Загрузка аватара пользователя
async function uploadAvatar(file) {
    if (!currentUser) throw new Error('Пользователь не авторизован');
    
    // Загружаем файл в Storage
    const url = await uploadImage(file, 'avatars', 'users');
    
    // Обновляем URL аватара в профиле
    await updateAvatar(url);
    
    return url;
}

async function uploadMultipleImages(files, bucket, folder = '') {
    const uploadPromises = files.map(file => uploadImage(file, bucket, folder));
    return await Promise.all(uploadPromises);
}

// ============================================
// ПОИСК
// ============================================

async function searchWorks(query, limit = 20) {
    const { data, error } = await supabaseClient
        .from('works')
        .select('*')
        .eq('is_private', false)
        .ilike('title', `%${query}%`)
        .limit(limit);
    
    if (error) throw error;
    return data || [];
}

// ============================================
// ТЕСТ ПОДКЛЮЧЕНИЯ
// ============================================

async function testConnection() {
    console.log('🔍 Проверка подключения к Supabase...');
    console.log('URL:', SUPABASE_URL);
    
    try {
        const { error } = await supabaseClient
            .from('profiles')
            .select('count', { count: 'exact', head: true });
        
        if (error) {
            console.error('❌ Ошибка подключения:', error.message);
            return false;
        } else {
            console.log('✅ Подключение к Supabase успешно!');
            return true;
        }
    } catch (e) {
        console.error('❌ Ошибка:', e.message);
        return false;
    }
}

// ============================================
// ДОПОЛНИТЕЛЬНЫЕ ФУНКЦИИ
// ============================================

function getSupabaseClient() {
    return supabaseClient;
}

// ============================================
// ЭКСПОРТ ФУНКЦИЙ
// ============================================

window.supabaseClient = {
    signUp,
    signIn,
    signOut,
    getCurrentUser,
    isAuthenticated,
    getProfile,
    updateProfile,
    updateAvatar,
    uploadAvatar,
    getWorks,
    getWorkById,
    createWork,
    addWorkImages,
    getUserWorks,
    likeWork,
    unlikeWork,
    isWorkLiked,
    getComments,
    addComment,
    followUser,
    unfollowUser,
    isFollowing,
    getFollowersCount,
    getVacancies,
    getUserVacancies,
    createVacancy,
    closeVacancy,
    uploadImage,
    uploadMultipleImages,
    searchWorks,
    testConnection,
    getSupabaseClient,
    get currentUser() { return currentUser; }
};

// ============================================
// ИНИЦИАЛИЗАЦИЯ (только один раз)
// ============================================

let initialized = false;
if (!initialized) {
    initialized = true;
    setTimeout(async () => {
        await getCurrentUser();
        await testConnection();
    }, 100);
}