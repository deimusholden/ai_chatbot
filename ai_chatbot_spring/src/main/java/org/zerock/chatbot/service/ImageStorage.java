package org.zerock.chatbot.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

// 업로드된 이미지(data URL)를 파일로 저장하고, 필요할 때 다시 data URL 로 읽어오는 컴포넌트
@Component
public class ImageStorage {

    private static final Pattern DATA_URL = Pattern.compile("^data:image/(png|jpe?g|gif|webp);base64,(.+)$", Pattern.DOTALL);
    private static final DateTimeFormatter STAMP = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private final Path dir;

    public ImageStorage(@Value("${chat.upload-dir:uploads}") String uploadDir) {
        this.dir = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    public Path getDir() {
        return dir;
    }

    // 파일로 저장하고 접근 경로(/uploads/파일명)를 돌려준다. 이미지 형식이 아니면 null
    public String save(String dataUrl, long id) {
        Matcher m = DATA_URL.matcher(dataUrl == null ? "" : dataUrl);
        if (!m.matches()) return null;
        String ext = m.group(1).equals("jpeg") ? "jpg" : m.group(1);
        String name = LocalDateTime.now().format(STAMP) + "_" + id + "." + ext;
        try {
            Files.createDirectories(dir);
            Files.write(dir.resolve(name), Base64.getDecoder().decode(m.group(2)));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return "/uploads/" + name;
    }

    // 저장된 파일을 OpenAI 전송용 data URL 로 변환 (파일이 없으면 null)
    public String readAsDataUrl(String imageUrl) {
        if (imageUrl == null) return null;
        Path file = dir.resolve(Paths.get(imageUrl).getFileName().toString());
        if (!Files.exists(file)) return null;
        String name = file.getFileName().toString();
        String ext = name.substring(name.lastIndexOf('.') + 1).toLowerCase();
        try {
            return "data:image/" + (ext.equals("jpg") ? "jpeg" : ext) + ";base64,"
                    + Base64.getEncoder().encodeToString(Files.readAllBytes(file));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
