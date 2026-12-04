const loginLink = byId("login-link");
const registerLink = byId("register-link");
loginLink.href = accountLink("login.html");
registerLink.href = accountLink("register.html");
byId("logout-button").addEventListener("click", logout);

function showAccount(active) {
    loginLink.hidden = active;
    registerLink.hidden = active;
    byId("user-name").hidden = !active;
    byId("logout-button").hidden = !active;
}

showAccount(sessionExists());
if (sessionExists() && !/\/(login|profile)\.html$/.test(location.pathname)) {
    authRequest("/users/me", "GET", undefined, {requireLogin:false})
        .then(user => { byId("user-name").textContent = user.first_name || user.username; })
        .catch(() => showAccount(sessionExists()));
}
window.addEventListener("storage", event => {
    if (event.key === "refresh_token" || event.key === null) location.reload();
    else if (event.key === "access_token") showAccount(sessionExists());
});
