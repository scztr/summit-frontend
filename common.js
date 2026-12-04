const byId = id => document.getElementById(id);

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

async function readApi(path) {
    const response = await fetch(API_URL + path);
    if (!response.ok) {
        const error = new Error("HTTP " + response.status);
        error.status = response.status;
        throw error;
    }
    return response.json();
}

function notice(node, text = "", error = false) {
    node.textContent = text;
    node.classList.toggle("error", error);
}

function sessionExists() {
    return Boolean(localStorage.getItem("access_token") || localStorage.getItem("refresh_token"));
}

function safeNext() {
    const next = new URLSearchParams(location.search).get("next");
    if (!next) return "index.html";
    try {
        const url = new URL(next, location.href);
        if (url.origin === location.origin && !/\/(?:login|register)\.html$/.test(url.pathname)) {
            return url.href;
        }
    } catch { /* Invalid return URL. */ }
    return "index.html";
}

function accountLink(page) {
    const onForm = /\/(?:login|register)\.html$/.test(location.pathname);
    const next = onForm ? safeNext() : location.pathname + location.search + location.hash;
    return page + "?next=" + encodeURIComponent(next);
}

function apiMessage(error, fallback) {
    const errors = error.responseJSON?.errors ?? error.responseJSON;
    if (typeof errors === "string") return errors;
    if (typeof errors?.detail === "string") return errors.detail;
    return fallback;
}

function publicUrl(value) {
    if (!value) return null;
    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch { return null; }
}

function mountainPhoto(mountain) {
    const placeholder = element("div", "image-placeholder", "Фото гори ще немає");
    const src = publicUrl(mountain.image);
    if (!src) return placeholder;
    const img = element("img", "card-image");
    img.alt = mountain.name;
    img.src = src;
    img.addEventListener("error", () => img.replaceWith(placeholder), { once: true });
    return img;
}

function tripUrl(routeId, tripId) {
    return "mountain.html?route=" + encodeURIComponent(routeId) + "#trip-" + encodeURIComponent(tripId);
}

const dateFormat = new Intl.DateTimeFormat("uk-UA", {day:"numeric", month:"short", year:"numeric", timeZone:"UTC"});
const priceFormat = new Intl.NumberFormat("uk-UA", {style:"currency", currency:"UAH", maximumFractionDigits:2});
function dates(trip) {
    const start = dateFormat.format(new Date(trip.start_date + "T12:00:00Z"));
    return trip.start_date === trip.end_date ? start : start + " — " + dateFormat.format(new Date(trip.end_date + "T12:00:00Z"));
}

function dataRow(list, label, value) {
    if (value === null || value === undefined || value === "") return;
    list.append(element("dt", "", label), element("dd", "", value));
}

const tripStates = {open:"Запис відкрито", closed:"Запис закрито", cancelled:"Скасовано"};
function favoriteError(error) {
    return error.status === 404 ? "Обране поки недоступне на цьому сервері." :
        apiMessage(error, "Не вдалося завантажити або змінити обране. Спробуйте ще раз.");
}
