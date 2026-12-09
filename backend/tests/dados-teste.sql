-- Conjunto pequeno e FIXO usado pelos testes automatizados.
-- Não é o seed de demonstração (esse fica no banco.sql). Os testes contam com estes valores exatos.
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE movimentacoes;
TRUNCATE TABLE produtos;
TRUNCATE TABLE categorias;
TRUNCATE TABLE usuarios;
SET FOREIGN_KEY_CHECKS = 1;

INSERT INTO usuarios (nome, email, senha_hash) VALUES
('Ana Souza',   'ana@estoque.com',   '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG'),
('Bruno Lima',  'bruno@estoque.com', '$2b$10$hbjlXke5AgNHjUJJHB6yGOqMtqddDNhW1kzHnBlHbFHKHX53ZQgKG');

INSERT INTO categorias (nome) VALUES
('Alimentos'), ('Bebidas'), ('Limpeza'), ('Escritório'), ('Eletrônicos'), ('Ferramentas');

INSERT INTO produtos (sku, nome, marca, descricao, categoria_id, unidade, quantidade, quantidade_minima, preco, fornecedor, localizacao, validade, usuario_id) VALUES
('ALI-001', 'Arroz branco 5kg', 'Camil', 'Arroz tipo 1, pacote de 5 kg.', 1, 'pct', 40, 10, 27.90, 'Distribuidora Sinop', 'Corredor A / Prat. 1', CURDATE() + INTERVAL 180 DAY, 1),
('ALI-002', 'Feijão carioca 1kg', 'Kicaldo', 'Feijão carioca tipo 1.', 1, 'pct', 6, 15, 8.49, 'Distribuidora Sinop', 'Corredor A / Prat. 2', CURDATE() + INTERVAL 20 DAY, 1),
('ALI-003', 'Leite UHT integral (caixa 12 un)', 'Italac', 'Caixa com 12 litros.', 1, 'cx', 3, 5, 54.90, 'Laticínios Teles Pires', 'Câmara fria', CURDATE() - INTERVAL 5 DAY, 2),
('BEB-001', 'Água mineral 500ml (caixa 12 un)', 'Crystal', NULL, 2, 'cx', 25, 10, 18.00, 'Águas do Norte', 'Corredor B / Prat. 1', CURDATE() + INTERVAL 300 DAY, 2),
('BEB-002', 'Café torrado 500g', 'Pilão', 'Café torrado e moído.', 2, 'pct', 12, 8, 19.90, 'Café Cerrado', 'Corredor B / Prat. 2', CURDATE() + INTERVAL 12 DAY, 1),
('LIM-001', 'Detergente neutro 500ml', 'Ypê', NULL, 3, 'un', 48, 24, 2.79, 'Limpa Bem', 'Corredor C / Prat. 1', NULL, 1),
('LIM-002', 'Álcool 70%', 'Tupi', 'Vendido a granel, por litro.', 3, 'L', 8.5, 10, 9.90, 'Limpa Bem', 'Corredor C / Prat. 2', CURDATE() + INTERVAL 400 DAY, 2),
('ESC-001', 'Papel A4 (caixa 10 resmas)', 'Chamex', 'Resmas de 500 folhas, 75 g/m².', 4, 'cx', 15, 5, 189.90, 'Papelaria Central', 'Sala 2', NULL, 2),
('ESC-002', 'Caneta esferográfica azul', 'BIC', NULL, 4, 'un', 120, 50, 1.50, 'Papelaria Central', 'Sala 2 / Gaveta 1', NULL, 1),
('ELE-001', 'Mouse USB', 'Logitech', 'Mouse óptico com fio.', 5, 'un', 7, 5, 39.90, 'TecInfo', 'Almoxarifado TI', NULL, 2),
('ELE-002', 'Cabo HDMI 2m', 'Multilaser', NULL, 5, 'un', 2, 4, 24.90, 'TecInfo', 'Almoxarifado TI', NULL, 1),
('FER-001', 'Parafuso 6mm', 'Ciser', 'Vendido por quilo.', 6, 'kg', 3.25, 1, 32.00, 'Ferragens Mato Grosso', 'Galpão / Caixa 7', NULL, 2);

INSERT INTO movimentacoes (produto_id, usuario_id, tipo, quantidade, observacao) VALUES
(1, 1, 'entrada', 50, 'Estoque inicial'),
(1, 2, 'saida', 10, 'Requisição da cozinha'),
(2, 1, 'entrada', 20, 'Estoque inicial'),
(2, 2, 'saida', 14, 'Requisição da cozinha'),
(3, 2, 'entrada', 3, 'Estoque inicial'),
(4, 2, 'entrada', 25, 'Estoque inicial'),
(5, 1, 'entrada', 12, 'Estoque inicial'),
(6, 1, 'entrada', 48, 'Estoque inicial'),
(7, 2, 'entrada', 8.5, 'Estoque inicial'),
(8, 2, 'entrada', 15, 'Estoque inicial'),
(9, 1, 'entrada', 150, 'Estoque inicial'),
(9, 2, 'saida', 30, 'Distribuição para as salas'),
(10, 2, 'entrada', 7, 'Estoque inicial'),
(11, 1, 'entrada', 2, 'Estoque inicial'),
(12, 2, 'entrada', 5, 'Estoque inicial'),
(12, 1, 'saida', 1.75, 'Manutenção do galpão');

UPDATE produtos SET imagem = 'exemplos/caneta-azul-bic.svg' WHERE sku = 'ESC-002';
