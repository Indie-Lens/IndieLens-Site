const SINONIMOS_GENERO = {
    "ação": ["Ação", "Action"],
    "acao": ["Ação", "Action"],
    "action": ["Ação", "Action"],
    "aventura": ["Aventura", "Adventure"],
    "adventure": ["Aventura", "Adventure"],
    "simulação": ["Simulação", "Simulation"],
    "simulacao": ["Simulação", "Simulation"],
    "simulation": ["Simulação", "Simulation"],
    "estratégia": ["Estratégia", "Strategy"],
    "estrategia": ["Estratégia", "Strategy"],
    "strategy": ["Estratégia", "Strategy"],
    "plataforma": ["Plataforma", "Platformer"],
    "platformer": ["Plataforma", "Platformer"],
    "terror": ["Terror", "Horror"],
    "horror": ["Terror", "Horror"],
    "corrida": ["Corrida", "Racing"],
    "racing": ["Corrida", "Racing"],
    "esportes": ["Esportes", "Sports"],
    "esporte": ["Esportes", "Sports"],
    "sports": ["Esportes", "Sports"],
    "rpg": ["RPG"],
    "roguelike": ["Roguelike"],
    "metroidvania": ["Metroidvania"],
    "puzzle": ["Puzzle"],
    "casual": ["Casual"],
    "indie": ["Indie"]
};

function normalizarTextoGenero(texto) {
    return String(texto || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function obterSinonimosGenero(generoTexto) {
    const bruto = typeof generoTexto === "string" ? generoTexto.trim() : "";
    if (!bruto || normalizarTextoGenero(bruto) === "todos") {
        return [];
    }

    const partes = bruto
        .split(/[,/;|]+/)
        .map((p) => p.trim())
        .filter((p) => p !== "" && normalizarTextoGenero(p) !== "todos");

    const termosUnicos = new Set();
    for (const parte of partes) {
        const chave = parte.toLowerCase();
        const chaveSemAcento = normalizarTextoGenero(parte);
        const sinonimos = SINONIMOS_GENERO[chave] || SINONIMOS_GENERO[chaveSemAcento] || [parte];
        for (const termo of sinonimos) {
            termosUnicos.add(termo);
        }
    }

    return Array.from(termosUnicos);
}

function generoCorresponde(generosTexto, generoFiltro) {
    const termos = obterSinonimosGenero(generoFiltro);
    if (termos.length === 0) return true;

    const textoNormalizado = normalizarTextoGenero(generosTexto);
    if (!textoNormalizado) return false;

    return termos.some((t) => textoNormalizado.includes(normalizarTextoGenero(t)));
}

/**
 * Gera cláusula SQL parameterized (OR entre sinônimos e entre múltiplos gêneros separados por vírgula/barra).
 */
function construirCondicaoGenero(generoTexto, coluna = "d.generos") {
    const termos = obterSinonimosGenero(generoTexto);
    if (termos.length === 0) {
        return { sql: "", params: [] };
    }

    const condicoes = termos.map(() => `LOWER(COALESCE(${coluna}, '')) LIKE LOWER(?)`);
    const params = termos.map((t) => `%${t}%`);

    return {
        sql: `(${condicoes.join(" OR ")})`,
        params
    };
}

module.exports = {
    SINONIMOS_GENERO,
    normalizarTextoGenero,
    obterSinonimosGenero,
    generoCorresponde,
    construirCondicaoGenero
};
