const form = byId("login-form");
const message = byId("message");
byId("go-register").href = accountLink("register.html");

async function checkLogin() {
    if (!sessionExists()) return;
    form.hidden = true;
    notice(message, "Перевіряємо вхід…");
    try {
        try {
            await sendAuthorizedRequest("/users/me", "GET");
        } catch (error) {
            if (error.status !== 401) throw error;
            await refreshAccessToken();
            await sendAuthorizedRequest("/users/me", "GET");
        }
        location.replace(safeNext());
    } catch (error) {
        if ([400, 401].includes(error.status)) {
            clearTokens();
            showAccount(false);
            notice(message);
        } else {
            notice(message, "Не вдалося перевірити вхід. Спробуйте ще раз.", true);
        }
        form.hidden = false;
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector("button");
    button.disabled = true;
    notice(message, "Входимо…");
    try {
        const response = await $.ajax({
            url: API_URL + "/token/", method: "POST", contentType: "application/json",
            data: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        localStorage.setItem("access_token", response.access);
        localStorage.setItem("refresh_token", response.refresh);
        location.replace(safeNext());
    } catch (error) {
        notice(message, error.status === 401 ? "Неправильне ім’я користувача або пароль." :
            apiMessage(error, "Не вдалося увійти. Перевірте з’єднання із сервером."), true);
    } finally { button.disabled = false; }
});
checkLogin();
