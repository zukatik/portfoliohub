// ============================================
// АВТОРИЗАЦИЯ (auth.html)
// ============================================

// Ждём загрузки Supabase клиента
async function waitForSupabase() {
    return new Promise((resolve) => {
        const checkInterval = setInterval(() => {
            if (window.supabaseClient && typeof window.supabaseClient.signUp === 'function') {
                clearInterval(checkInterval);
                resolve();
            }
        }, 100);
        
        // Таймаут через 5 секунд
        setTimeout(() => {
            clearInterval(checkInterval);
            resolve();
        }, 5000);
    });
}

// Переключение между формами
const switchBtns = document.querySelectorAll('.auth-switch-btn');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

if (switchBtns.length) {
    switchBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const formType = btn.getAttribute('data-form');
            
            switchBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            if (formType === 'login') {
                loginForm.classList.add('active');
                registerForm.classList.remove('active');
            } else {
                registerForm.classList.add('active');
                loginForm.classList.remove('active');
            }
        });
    });
}

// Обработчик выхода из аккаунта
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        
        try {
            await window.supabaseClient.signOut();
            
            // Очищаем localStorage полностью
            localStorage.clear();
            
            // Перенаправляем на страницу входа
            window.location.href = 'auth.html';
        } catch (error) {
            console.error('Ошибка выхода:', error);
            alert('Не удалось выйти из аккаунта');
        }
    });
}

// Показать/скрыть пароль
document.querySelectorAll('.toggle-password').forEach(icon => {
    icon.addEventListener('click', function() {
        const input = this.parentElement.querySelector('input');
        if (input.type === 'password') {
            input.type = 'text';
            this.classList.remove('fa-eye-slash');
            this.classList.add('fa-eye');
        } else {
            input.type = 'password';
            this.classList.remove('fa-eye');
            this.classList.add('fa-eye-slash');
        }
    });
});

// Вход
document.getElementById('login-form-element')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!window.supabaseClient) {
        alert('Подождите, идёт подключение к серверу...');
        return;
    }
    
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!email || !password) {
        alert('Пожалуйста, заполните все поля');
        return;
    }
    
    try {
        const result = await window.supabaseClient.signIn(email, password);
        if (result) {
            alert('Вход выполнен успешно!');
            window.location.href = 'index.html';
        }
    } catch (error) {
        console.error('Ошибка входа:', error);
        alert('Ошибка входа: ' + (error.message || 'Проверьте email и пароль'));
    }
});

// Регистрация
document.getElementById('register-form-element')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!window.supabaseClient) {
        alert('Подождите, идёт подключение к серверу...');
        return;
    }
    
    const firstName = document.getElementById('reg-firstname').value.trim();
    const lastName = document.getElementById('reg-lastname').value.trim();
    const username = document.getElementById('reg-username').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const password = document.getElementById('reg-password').value;
    const passwordConfirm = document.getElementById('reg-password-confirm').value;
    const profession = document.getElementById('reg-profession').value;
    const termsCheckbox = document.querySelector('#register-form-element input[type="checkbox"]');
    
    if (!firstName || !lastName) {
        alert('Пожалуйста, введите имя и фамилию');
        return;
    }
    
    if (!username || username.length < 3) {
        alert('Имя пользователя должно содержать не менее 3 символов');
        return;
    }
    
    if (!email) {
        alert('Пожалуйста, введите email');
        return;
    }
    
    if (password.length < 6) {
        alert('Пароль должен содержать не менее 6 символов');
        return;
    }
    
    if (password !== passwordConfirm) {
        alert('Пароли не совпадают');
        return;
    }
    
    if (!profession) {
        alert('Пожалуйста, выберите профессию');
        return;
    }
    
    if (!termsCheckbox?.checked) {
        alert('Пожалуйста, примите условия использования');
        return;
    }
    
    try {
        const fullName = `${firstName} ${lastName}`;
        const result = await window.supabaseClient.signUp(email, password, {
            username: username,
            fullName: fullName,
            profession: profession
        });
        
        if (result) {
            alert('Регистрация успешна! Проверьте почту для подтверждения.');
            
            // Переключаемся на форму входа
            const loginSwitchBtn = document.querySelector('.auth-switch-btn[data-form="login"]');
            if (loginSwitchBtn) loginSwitchBtn.click();
            
            // Очищаем форму
            e.target.reset();
        }
        
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        alert('Ошибка регистрации: ' + (error.message || 'Попробуйте другой email'));
    }
});

// Восстановление пароля (заглушка)
document.querySelector('.forgot-link')?.addEventListener('click', (e) => {
    e.preventDefault();
    alert('Функция восстановления пароля будет доступна позже');
});

// Социальная авторизация (заглушка)
document.querySelectorAll('.social-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        alert('Социальная авторизация будет добавлена позже');
    });
});

// Проверка, авторизован ли пользователь
(async () => {
    await waitForSupabase();
    
    if (window.supabaseClient) {
        const user = await window.supabaseClient.getCurrentUser();
        if (user && window.location.pathname.includes('auth.html')) {
            // Если уже авторизован и на странице входа — перенаправляем
            window.location.href = 'index.html';
        }
    }
})();