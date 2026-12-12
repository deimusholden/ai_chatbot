package org.zerock.chatbot.entity;

import lombok.*;

import javax.persistence.*;

// 대화 메시지 (게시판의 Reply 에 해당)
@Entity
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Getter
@ToString(exclude = "room")
@Table(name = "tbl_chat_message")
public class ChatMessage extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long mno;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private MessageRole role;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String content;

    // [추가 기능] 멀티모달 : 첨부 이미지는 파일로 저장하고 경로와 원본 파일명만 DB 에 둔다
    private String imageUrl;

    private String imageName;

    // [추가 기능] 답변 평가 : 1(좋아요) / -1(별로예요) / 0(평가 없음)
    private int feedback;

    // [추가 기능] 토큰 사용량 (AI 답변에만 기록)
    private int tokens;

    @ManyToOne(fetch = FetchType.LAZY)
    private ChatRoom room;

    public void changeFeedback(int feedback) {
        this.feedback = feedback;
    }
}
