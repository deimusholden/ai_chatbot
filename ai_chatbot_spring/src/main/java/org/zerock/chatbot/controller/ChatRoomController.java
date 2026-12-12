package org.zerock.chatbot.controller;

import lombok.RequiredArgsConstructor;
import lombok.extern.log4j.Log4j2;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;
import org.zerock.chatbot.dto.ChatRoomDTO;
import org.zerock.chatbot.dto.PageRequestDTO;
import org.zerock.chatbot.entity.Persona;
import org.zerock.chatbot.service.ChatRoomService;
import org.zerock.chatbot.service.OpenAiClient;

// 대화방 화면 (Thymeleaf View 반환)
@Controller
@RequestMapping("/chat/")
@Log4j2
@RequiredArgsConstructor
public class ChatRoomController {

    private final ChatRoomService chatRoomService;
    private final OpenAiClient openAiClient;

    // 모든 화면에서 페르소나 목록과 AI 상태를 사용할 수 있도록
    @ModelAttribute("personas")
    public Persona[] personas() {
        return Persona.values();
    }

    @ModelAttribute("aiModel")
    public String aiModel() {
        return openAiClient.getModel();
    }

    @GetMapping("/list")
    public void list(PageRequestDTO pageRequestDTO, Model model) {
        log.info("list............" + pageRequestDTO);
        model.addAttribute("result", chatRoomService.getList(pageRequestDTO));
    }

    @GetMapping("/register")
    public void register() {
        log.info("register get...");
    }

    @PostMapping("/register")
    public String registerPost(ChatRoomDTO dto, RedirectAttributes redirectAttributes) {
        log.info("dto..." + dto);
        Long rno = chatRoomService.register(dto);
        redirectAttributes.addFlashAttribute("msg", rno);
        return "redirect:/chat/room?rno=" + rno; // 만들자마자 대화 화면으로
    }

    // 대화 화면 / 수정 화면
    @GetMapping({"/room", "/modify"})
    public void read(Long rno, @ModelAttribute("requestDTO") PageRequestDTO requestDTO, Model model) {
        log.info("rno: " + rno);
        model.addAttribute("dto", chatRoomService.get(rno));
    }

    @PostMapping("/modify")
    public String modify(ChatRoomDTO dto, @ModelAttribute("requestDTO") PageRequestDTO requestDTO,
                         RedirectAttributes redirectAttributes) {
        log.info("modify........" + dto);
        chatRoomService.modify(dto);

        redirectAttributes.addAttribute("rno", dto.getRno());
        redirectAttributes.addAttribute("page", requestDTO.getPage());
        redirectAttributes.addAttribute("type", requestDTO.getType());
        redirectAttributes.addAttribute("keyword", requestDTO.getKeyword());
        return "redirect:/chat/room";
    }

    @PostMapping("/remove")
    public String remove(long rno, RedirectAttributes redirectAttributes) {
        log.info("remove rno: " + rno);
        chatRoomService.remove(rno);
        redirectAttributes.addFlashAttribute("msg", rno);
        return "redirect:/chat/list";
    }
}
