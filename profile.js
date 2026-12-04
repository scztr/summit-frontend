const container = byId("saved-trips");
async function loadFavorites() {
    const reload = byId("reload-favorites");
    reload.disabled = true;
    notice(byId("favorite-status"), "Завантажуємо обране…");
    try {
        const list = await authRequest("/favorites");
        container.replaceChildren(...list.map(item => {
            const card = element("article", "offer");
            const title = element("h3");
            const link = element("a", "text-link", item.trip.title);
            link.href = tripUrl(item.trip.route_id, item.trip.id);
            title.append(link);
            const remove = element("button", "secondary", "Вилучити");
            remove.addEventListener("click", async () => {
                remove.disabled = true;
                try {
                    try { await authRequest("/favorites/" + item.id, "DELETE"); }
                    catch (error) { if (error.status !== 404) throw error; }
                    card.remove();
                    notice(byId("favorite-status"), container.children.length ? "Вилучено з обраного." : "Обраних сходжень поки немає.");
                } catch (error) { notice(byId("favorite-status"), favoriteError(error), true); }
                finally { remove.disabled = false; }
            });
            card.append(title, element("p", "muted", dates(item.trip) + " · " + priceFormat.format(Number(item.trip.price))), remove);
            return card;
        }));
        notice(byId("favorite-status"), list.length ? "" : "Обраних сходжень поки немає.");
    } catch (error) { notice(byId("favorite-status"), favoriteError(error), true); }
    finally { reload.disabled = false; }
}

async function profile() {
    if (!sessionExists()) { redirectToLogin(); return; }
    notice(byId("message"), "Завантажуємо профіль…");
    try {
        const user = await authRequest("/users/me");
        const info = byId("profile-fields");
        dataRow(info, "Ім’я користувача", user.username);
        dataRow(info, "Ім’я та прізвище", [user.first_name, user.last_name].filter(Boolean).join(" "));
        dataRow(info, "Електронна пошта", user.email);
        byId("profile").hidden = false;
        notice(byId("message"));
        loadFavorites();
    } catch (error) { notice(byId("message"), apiMessage(error, "Не вдалося завантажити профіль. Оновіть сторінку."), true); }
}
byId("reload-favorites").addEventListener("click", loadFavorites);
profile();
