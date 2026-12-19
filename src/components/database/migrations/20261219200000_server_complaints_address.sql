-- A server's address for complaints (US-B40, US-B56): what the latest check that found the server answering
-- read. A check that finds it answering with none, or with anything but a SimpleX address, leaves it null; a check
-- that finds it not answering does not touch it. The servers validator replaces it; `anon` reads it with the rest of
-- the server, by the policy that lets it read the servers. Its form is the validator's to decide, not the schema's.
ALTER TABLE servers ADD COLUMN complaints_address TEXT;
