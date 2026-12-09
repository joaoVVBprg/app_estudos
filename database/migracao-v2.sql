-- Só precisa rodar manualmente se você NÃO quiser esperar a migração automática do servidor.
-- (O servidor já faz isso sozinho ao iniciar.)
ALTER TABLE nos_mapa ADD COLUMN cor VARCHAR(7) NOT NULL DEFAULT '#ffffff';
