const SINONIMOS_GENERO = {
    "ação": ["Ação", "Action"],
    "acao": ["Ação", "Action"],
    "aventura": ["Aventura", "Adventure"],
    "simulação": ["Simulação", "Simulation"],
    "simulacao": ["Simulação", "Simulation"],
    "estratégia": ["Estratégia", "Strategy"],
    "estrategia": ["Estratégia", "Strategy"],
    "plataforma": ["Plataforma", "Platformer"],
    "terror": ["Terror", "Horror"],
    "corrida": ["Corrida", "Racing"],
    "esportes": ["Esportes", "Sports"],
    "esporte": ["Esportes", "Sports"],
    "rpg": ["RPG"],
    "roguelike": ["Roguelike"],
    "indie": ["Indie"]
};

/**
 * Gera cláusula SQL parameterized (OR entre sinônimos e entre múltiplos gêneros separados por vírgula/barra).
 */
function construirCondicaoGenero(generoTexto, coluna = "d.generos") {
    const bruto = typeof generoTexto === "string" ? generoTexto.trim() : "";
    if (!bruto || bruto.toLowerCase() === "todos") {
        return { sql: "", params: [] };
    }

    const partes = bruto
        .split(/[,/;|]+/)
        .map((p) => p.trim())
        .filter((p) => p !== "" && p.toLowerCase() !== "todos");

    if (partes.length === 0) {
        return { sql: "", params: [] };
    }

    const termosUnicos = new Set();
    for (const parte of partes) {
        const chave = parte.toLowerCase();
        const sinonimos = SINONIMOS_GENERO[chave] || [parte];
        for (const termo of sinonimos) {
            termosUnicos.add(termo);
        }
    }

    const termos = Array.from(termosUnicos);
    const condicoes = termos.map(() => `LOWER(COALESCE(${coluna}, '')) LIKE LOWER(?)`);
    const params = termos.map((t) => `%${t}%`);

    return {
        sql: `(${condicoes.join(" OR ")})`,
        params
    };
}

module.exports = {
    SINONIMOS_GENERO,
    construirCondicaoGenero
};
