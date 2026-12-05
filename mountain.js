const params = new URLSearchParams(location.search);
const difficulties = {easy:"Легкий", medium:"Середній", hard:"Складний"};
const catalogParams = new URLSearchParams();
for (const key of ["country", "q"]) if (params.get(key)) catalogParams.set(key, params.get(key));
byId("catalog-link").href = "index.html" + (catalogParams.size ? "?" + catalogParams : "");
let mountain;
let activeRoute;
let trips;
let organizations;
let favoriteIds = new Map();
const booked = new Set();
const full = new Set();
let routeVersion = 0;
let favoriteLoad;

function loadFavorites() {
    if (!sessionExists()) return Promise.resolve();
    return authRequest("/favorites", "GET", undefined, {requireLogin:false}).then(list => {
        favoriteIds = new Map(list.map(favorite => [favorite.trip.id, favorite.id]));
    }).catch(() => {
        showAccount(sessionExists());
    });
}

async function weather() {
    const button = byId("weather-reload");
    button.disabled = true;
    notice(byId("weather-status"), "Отримуємо прогноз…");
    try {
        const forecast = await readApi("/mountains/" + mountain.id + "/weather");
        const dateLabel = new Intl.DateTimeFormat("uk-UA", {weekday:"short", day:"numeric", month:"short", timeZone:"UTC"});
        const measurement = (value, unit) => value == null ? "—" : value + unit;
        const days = forecast.daily.map(day => {
            const box = element("div", "weather-day");
            const date = new Date(day.date + "T12:00:00Z");
            box.append(element("strong", "", dateLabel.format(date)),
                element("span", "temperature", measurement(day.temperature_min, "°") + " / " + measurement(day.temperature_max, "°")),
                element("small", "", "Вітер " + measurement(day.wind_speed_max, " м/с")),
                element("small", "", "Опади " + measurement(day.precipitation_sum, " мм")));
            return box;
        });
        byId("weather").replaceChildren(...days);
        notice(byId("weather-status"));
    } catch (error) {
        byId("weather").replaceChildren();
        notice(byId("weather-status"), error.status === 409 ? "Для цієї гори ще не вказані координати." :
            "Прогноз зараз недоступний. Маршрути й запис доступні нижче.", true);
    } finally { button.disabled = false; }
}

async function showStops(route, version) {
    byId("stops").replaceChildren();
    notice(byId("stops-status"), "Завантажуємо зупинки…");
    try {
        const stops = await readApi("/routes/" + route.id + "/stops");
        if (version !== routeVersion) return;
        byId("stops").replaceChildren(...stops.map(stop => {
            const li = element("li");
            const heading = element("div", "stop-heading");
            heading.append(element("strong", "", stop.name), element("span", "muted", stop.altitude + " м"));
            li.append(heading, element("p", "", stop.description));
            return li;
        }));
        notice(byId("stops-status"), stops.length ? "" : "Зупинки ще не додано.");
    } catch {
        if (version === routeVersion) notice(byId("stops-status"), "Не вдалося завантажити зупинки.", true);
    }
}

function offer(trip) {
    const card = element("article", "offer");
    card.id = "trip-" + trip.id;
    const heading = element("div", "offer-heading");
    const name = element("div");
    const stateLabel = element("span", "state");
    name.append(stateLabel,
        element("h3", "", trip.title), element("p", "muted", dates(trip)));
    heading.append(name, element("strong", "price", priceFormat.format(Number(trip.price))));
    const organizer = organizations?.find(org => org.id === trip.organizer_id);
    const details = element("details", "terms");
    details.append(element("summary", "", "Організатор та умови"));
    const info = element("dl", "data-list");
    if (organizer) {
        dataRow(info, "Організатор", organizer.name);
        dataRow(info, "Контакти", [organizer.email, organizer.phone].filter(Boolean).join(" · "));
    } else dataRow(info, "Організатор", "Дані організатора недоступні.");
    dataRow(info, "Місткість групи", trip.capacity);
    dataRow(info, "Оренда спорядження", trip.rent ? trip.rent_detail || "Доступна" : "Без оренди");
    dataRow(info, "Супровід", trip.support || (trip.sherpa ? "Передбачено" : "Без супроводу"));
    dataRow(info, "Включено", trip.services);
    dataRow(info, "Що взяти", trip.requirements);
    details.append(info);
    const actions = element("div", "actions");
    const book = element("button");
    const save = element("button", "secondary");
    const status = element("p", "notice inline-notice");
    status.setAttribute("role", "status");
    let bookingPending = false;
    function syncButtons() {
        stateLabel.textContent = full.has(trip.id) ? "Групу набрано" : tripStates[trip.status] || trip.status;
        stateLabel.classList.toggle("is-open", trip.status === "open" && !full.has(trip.id));
        book.disabled = bookingPending || trip.status !== "open" || booked.has(trip.id) || full.has(trip.id);
        book.textContent = booked.has(trip.id) ? "Ви записані" : full.has(trip.id) ? "Місць немає" :
            trip.status === "open" ? "Записатися" : tripStates[trip.status] || "Запис недоступний";
        const saved = favoriteIds.has(trip.id);
        save.textContent = saved ? "В обраному" : "В обране";
        save.setAttribute("aria-pressed", String(saved));
    }
    function ensureLogin() {
        if (sessionExists()) return true;
        history.replaceState(null, "", "#" + card.id);
        redirectToLogin();
        return false;
    }
    book.addEventListener("click", async () => {
        if (!ensureLogin()) return;
        bookingPending = true;
        book.disabled = true;
        notice(status, "Оформлюємо запис…");
        try {
            const response = await authRequest("/trips/" + trip.id + "/book", "POST");
            booked.add(trip.id);
            if (typeof response === "string") {
                // Повторний запит може надійти зі вкладки зі старим статусом.
                const current = await readApi("/trips/" + trip.id).catch(() => null);
                if (current) trip.status = current.status;
            } else if (response.trip_status) {
                trip.status = response.trip_status;
            }
            notice(status, typeof response === "string" ? "Ви вже записані на це сходження." :
                "Ви записані. Перевірте підтвердження на пошті, вказаній у профілі.");
        } catch (error) {
            const text = apiMessage(error, "Не вдалося записатися. Спробуйте ще раз.");
            if (error.status === 409 && text === "Місць немає") full.add(trip.id);
            if (error.status === 409 && text.includes("закрито")) trip.status = "closed";
            notice(status, text, true);
        } finally { bookingPending = false; syncButtons(); }
    });
    save.addEventListener("click", async () => {
        if (!ensureLogin()) return;
        save.disabled = true;
        try {
            await favoriteLoad;
            if (favoriteIds.has(trip.id)) {
                try {
                    await authRequest("/favorites/" + favoriteIds.get(trip.id), "DELETE");
                } catch (error) { if (error.status !== 404) throw error; }
                favoriteIds.delete(trip.id);
                notice(status, "Вилучено з обраного.");
            } else {
                const item = await authRequest("/favorites", "POST", {trip_id:trip.id});
                favoriteIds.set(trip.id, item.id);
                notice(status, "Збережено в обраному.");
            }
        } catch (error) { notice(status, favoriteError(error), true); }
        finally { save.disabled = false; syncButtons(); }
    });
    syncButtons();
    // The initial favorites request may finish after the offers are visible.
    favoriteLoad.then(syncButtons);
    actions.append(book, save);
    card.append(heading, details, actions, status);
    return card;
}

async function showOffers(route, version) {
    byId("offers").replaceChildren();
    notice(byId("offers-status"), "Завантажуємо пропозиції…");
    try {
        const [allTrips, allOrgs] = await Promise.all([
            trips ?? readApi("/trips"), organizations ?? readApi("/organizers").catch(() => null),
        ]);
        if (version !== routeVersion) return;
        trips = allTrips;
        organizations = allOrgs;
        const list = trips.filter(t => t.route_id === route.id).sort((a,b) => a.start_date.localeCompare(b.start_date));
        byId("offers").replaceChildren(...list.map(offer));
        notice(byId("offers-status"), list.length ? "" : "Організатори ще не додали сходжень на цей маршрут.");
        if (/^#trip-\d+$/.test(location.hash)) byId(location.hash.slice(1))?.scrollIntoView({block:"center"});
    } catch {
        if (version === routeVersion) notice(byId("offers-status"), "Не вдалося завантажити пропозиції. Оберіть маршрут ще раз.", true);
    }
}

function selectRoute(route, keepHash = false) {
    activeRoute = route;
    const version = ++routeVersion;
    const url = new URL(location.href);
    url.searchParams.set("id", mountain.id);
    if (route) url.searchParams.set("route", route.id);
    else url.searchParams.delete("route");
    if (!keepHash) url.hash = "";
    history.replaceState(null, "", url);
    for (const button of byId("routes").children) {
        button.setAttribute("aria-expanded", String(route != null && button.dataset.id === String(route.id)));
    }
    byId("route-detail").hidden = !route;
    if (!route) return;
    byId("route-name").textContent = route.name;
    byId("route-info").textContent = (difficulties[route.difficult] || route.difficult) + " · Днів у дорозі: " + route.duration;
    byId("route-note").textContent = route.description;
    showStops(route, version);
    showOffers(route, version);
}

async function loadRoutes() {
    try {
        const all = await readApi("/routes");
        const list = all.filter(r => r.mountain_id === mountain.id);
        byId("routes").replaceChildren(...list.map(route => {
            const button = element("button", "chip", route.name);
            button.dataset.id = route.id;
            button.type = "button";
            button.setAttribute("aria-controls", "route-detail");
            button.setAttribute("aria-expanded", "false");
            button.addEventListener("click", () => {
                selectRoute(activeRoute === route ? null : route);
                if (activeRoute && byId("route-name").getBoundingClientRect().bottom > window.innerHeight) {
                    button.scrollIntoView({block: "start"});
                }
            });
            return button;
        }));
        notice(byId("routes-status"), list.length ? "" : "Маршрути для цієї гори ще не додано.");
        const linkedRoute = list.find(route => String(route.id) === params.get("route"));
        if (linkedRoute) selectRoute(linkedRoute, true);
    } catch { notice(byId("routes-status"), "Не вдалося завантажити маршрути. Оновіть сторінку.", true); }
}

async function loadMountain() {
    try {
        let id = params.get("id");
        if (!id && /^\d+$/.test(params.get("route"))) id = (await readApi("/routes/" + params.get("route"))).mountain_id;
        if (!/^\d+$/.test(id || "")) throw Object.assign(new Error(), {status:404});
        mountain = await readApi("/mountains/" + id);
        document.title = mountain.name + " — Summit";
        byId("mountain-name").textContent = mountain.name;
        byId("mountain-description").textContent = mountain.description;
        byId("mountain-meta").textContent = mountain.height + " м";
        readApi("/countries").then(countries => {
            const country = countries.find(c => c.id === mountain.country_id);
            if (country) byId("mountain-meta").textContent = country.name + " · " + mountain.height + " м";
        }).catch(() => {});
        byId("mountain-picture").append(mountainPhoto(mountain));
        const view = publicUrl(mountain.summit_view);
        if (view) { byId("summit-view").href = view; byId("summit-view").hidden = false; }
        byId("mountain").hidden = false;
        notice(byId("message"));
        favoriteLoad = loadFavorites();
        loadRoutes();
        weather();
    } catch (error) {
        notice(byId("message"), error.status === 404 ? "Гору не знайдено. Оберіть іншу в каталозі." :
            "Не вдалося завантажити гору. Оновіть сторінку.", true);
    }
}
byId("weather-reload").addEventListener("click", weather);
loadMountain();
