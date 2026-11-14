import api from './axios';

export interface UserPreferences {
    /** O bot do tutor pode soltar dicas e convites automáticos durante a modelagem. */
    botTips: boolean;
}

export async function getPreferences(): Promise<UserPreferences> {
    const res = await api.get('/me/preferences');
    return res.data;
}

export async function setBotTips(botTips: boolean): Promise<UserPreferences> {
    const res = await api.put('/me/preferences', { botTips });
    return res.data;
}
