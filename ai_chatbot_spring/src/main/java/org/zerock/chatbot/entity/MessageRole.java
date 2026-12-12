package org.zerock.chatbot.entity;

// OpenAI Chat Completions 의 role 과 대응
public enum MessageRole {
    USER, ASSISTANT;

    public String apiName() {
        return name().toLowerCase();
    }
}
