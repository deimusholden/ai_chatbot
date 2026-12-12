package org.zerock.chatbot.entity;

import lombok.*;

import javax.persistence.*;

// 대화방 (게시판의 Board 에 해당)
@Entity
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Getter
@ToString(exclude = "writer")
@Table(name = "tbl_chat_room")
public class ChatRoom extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long rno;

    private String title;

    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private Persona persona;

    // [추가 기능] AI 가 만든 대화 3줄 요약
    @Column(length = 2000)
    private String summary;

    // FK(ChatRoom) -> PK(Member)
    @ManyToOne(fetch = FetchType.LAZY)
    private Member writer;

    public void changeTitle(String title) {
        this.title = title;
    }

    public void changePersona(Persona persona) {
        this.persona = persona;
    }

    public void changeSummary(String summary) {
        this.summary = summary;
    }
}
