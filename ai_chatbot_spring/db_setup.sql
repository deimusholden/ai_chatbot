-- MariaDB 관리자(root)로 접속해서 한 번만 실행
CREATE DATABASE IF NOT EXISTS springex DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
CREATE USER IF NOT EXISTS 'springuser'@'localhost' IDENTIFIED BY '54321';
GRANT ALL PRIVILEGES ON springex.* TO 'springuser'@'localhost';
FLUSH PRIVILEGES;
