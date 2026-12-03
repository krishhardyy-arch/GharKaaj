import { getToken, clearLogin } from "./auth.js";

// one function for all the calls to the backend, it adds the token and handles expired login
export const apiRequest = async (path, method = "GET", body = null) => {
    let options = {
        method: method,
        headers: { "Authorization": "Bearer " + getToken() }
    };
    if (body) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    try {
        let response = await fetch(path, options);
        let data = await response.json();

        // token expired or fake
        if (response.status === 401) {
            alert("Your login is not valid anymore. Please login again");
            clearLogin();
            window.location.href = "/login";
        }
        return { ok: response.ok, status: response.status, data: data };
    } catch (error) {
        return { ok: false, status: 0, data: { message: "Could not connect to the server. Please try again" } };
    }
};

// shows the message of the backend, but not again when the login problem was already shown
export const showMessage = (result) => {
    if (result.status !== 401) {
        alert(result.data.message);
    }
};
