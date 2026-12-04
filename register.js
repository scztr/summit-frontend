const form = byId("register-form");
const confirmation = form.elements.confirmation;
const message = byId("message");
byId("go-login").href = accountLink("login.html");

function fieldError(input, text = "") {
    byId(input.name + "-error").textContent = text;
    if (text) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
}

function mismatch() {
    return confirmation.value !== form.elements.password.value;
}

function showMismatch() {
    fieldError(confirmation, "Паролі не збігаються.");
}

form.addEventListener("input", event => {
    fieldError(event.target);
    if (event.target === form.elements.password || event.target === confirmation) {
        if (confirmation.value && mismatch()) showMismatch();
        else fieldError(confirmation);
    }
    notice(message);
});

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (mismatch()) {
        showMismatch();
        confirmation.focus();
        return;
    }
    const button = form.querySelector("button");
    button.disabled = true;
    notice(message, "Створюємо акаунт…");
    try {
        await $.ajax({
            url: API_URL + "/users", method: "POST", contentType: "application/json",
            data: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        form.reset();
        notice(message, "Акаунт створено. Тепер можна увійти.");
        byId("go-login").focus();
    } catch (error) {
        const errors = error.responseJSON?.errors;
        let first;
        if (errors && typeof errors === "object") {
            for (const [key, value] of Object.entries(errors)) {
                const input = form.elements.namedItem(key);
                if (!(input instanceof HTMLInputElement)) continue;
                fieldError(input, Array.isArray(value) ? value.join(" ") : String(value));
                first ??= input;
            }
        }
        if (first) { notice(message); first.focus(); }
        else notice(message, apiMessage(error, "Не вдалося зареєструватися. Спробуйте ще раз."), true);
    } finally { button.disabled = false; }
});
