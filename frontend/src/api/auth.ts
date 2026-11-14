import api from './axios';

export async function login(email: string, password: string) {
    try {
        const response = await api.post('/login', { email, password });
        return response.data;
    } catch (err) {
        console.error('axios login error', err);
        throw err;
    }
}

export function logout() {
    localStorage.removeItem('token');
}

export function getToken() {
    return localStorage.getItem('token');
}