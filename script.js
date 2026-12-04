const query = new URLSearchParams(location.search);
let selected = query.get("country") || "";
let mountains = [];
let countries = [];
let loaded = false;
const search = byId("search");
search.value = query.get("q") || "";

function updateUrl() {
    const url = new URL(location.href);
    if (selected) url.searchParams.set("country", selected);
    else url.searchParams.delete("country");
    if (search.value) url.searchParams.set("q", search.value);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
}

function filters() {
    const group = byId("countries");
    group.replaceChildren();
    for (const country of [{id:"", name:"Усі країни"}, ...countries]) {
        const id = String(country.id);
        const button = element("button", "chip", country.name);
        button.type = "button";
        button.setAttribute("aria-pressed", String(selected === id));
        button.addEventListener("click", () => {
            selected = id;
            group.querySelectorAll("button").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
            updateUrl();
            render();
        });
        group.append(button);
    }
}

function mountainCard(mountain) {
    const a = element("a", "card mountain-card");
    const params = new URLSearchParams({id:String(mountain.id)});
    if (selected) params.set("country", selected);
    if (search.value) params.set("q", search.value);
    a.href = "mountain.html?" + params;
    const media = element("div", "card-media");
    media.append(mountainPhoto(mountain), element("span", "altitude", mountain.height + " м"));
    const body = element("div", "card-content");
    const country = countries.find(c => c.id === mountain.country_id);
    body.append(element("span", "country-name", country?.name || ""), element("h3", "", mountain.name),
        element("p", "description", mountain.description), element("span", "card-link", "Переглянути маршрути →"));
    a.append(media, body);
    return a;
}

function render() {
    const term = search.value.trim().toLocaleLowerCase("uk");
    const list = mountains.filter(m => (!selected || String(m.country_id) === selected)
        && m.name.toLocaleLowerCase("uk").includes(term));
    byId("mountains").replaceChildren(...list.map(mountainCard));
    notice(byId("message"), list.length ? "" : mountains.length ?
        "За цим вибором гір не знайдено." : "У каталозі поки немає гір.");
}

async function loadCatalog() {
    byId("reload").disabled = true;
    notice(byId("message"), "Завантажуємо каталог…");
    try {
        [countries, mountains] = await Promise.all([readApi("/countries"), readApi("/mountains")]);
        if (!countries.some(c => String(c.id) === selected)) selected = "";
        loaded = true;
        filters();
        updateUrl();
        render();
    } catch {
        notice(byId("message"), "Не вдалося завантажити каталог. Перевірте з’єднання та натисніть «Оновити».", true);
    } finally { byId("reload").disabled = false; }
}
search.addEventListener("input", () => { if (loaded) { updateUrl(); render(); } });
byId("reload").addEventListener("click", loadCatalog);
loadCatalog();
