import mysql from "mysql2/promise";

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    enableKeepAlive: true,        // ← sends TCP keepalive
    keepAliveInitialDelay: 10000, // ← first keepalive after 10s idle
    idleTimeout: 60000,    
    queueLimit: 0,
    timezone: "Z",
});

// Run `fn(conn)` inside a transaction. Commits on success, rolls back on error.
pool.transaction = async function (fn) {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const result = await fn(conn);
        await conn.commit();
        return result;
    } catch (e) {
        try { await conn.rollback(); } catch { /* ignore rollback failure */ }
        throw e;
    } finally {
        conn.release();
    }
};

export default pool;