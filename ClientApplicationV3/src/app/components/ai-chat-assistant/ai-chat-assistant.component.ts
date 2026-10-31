import {
  Component, Input, OnChanges, SimpleChanges,
  ElementRef, ViewChild, AfterViewChecked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AIService, ChatMessage, AIValidationResult } from '../../services/AI.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

@Component({
  selector: 'app-ai-chat-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-chat-assistant.component.html',
})
export class AIChatAssistantComponent implements AfterViewChecked, OnChanges {
  /** Optional: pass current form data for context-aware validation */
  @Input() formData: Record<string, any> = {};
  /** Optional: pass form title for context */
  @Input() formTitle = '';

  @ViewChild('messageContainer') private messageContainer?: ElementRef<HTMLDivElement>;

  isOpen = false;
  isTyping = false;
  hasUnread = false;
  inputText = '';
  messages: ChatMessage[] = [];
  validationResult: AIValidationResult | null = null;

  starterPrompts = [
    'What information do I need to fill this form?',
    'Validate my current form entries',
    'What does the "tax ID" field mean?',
    'Help me fill the address fields',
  ];

  constructor(private aiService: AIService, private toastr: ToastrNotificationService) {}

  ngOnChanges(changes: SimpleChanges): void {
    // Reset validation when form data changes
    if (changes['formData']) {
      this.validationResult = null;
    }
  }

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  toggleChat(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.hasUnread = false;
  }

  clearChat(): void {
    this.messages = [];
    this.validationResult = null;
  }

  async sendStarter(text: string): Promise<void> {
    this.inputText = text;
    await this.sendMessage();
  }

  async sendMessage(): Promise<void> {
    const text = this.inputText.trim();
    if (!text || this.isTyping) return;

    this.messages.push({ role: 'user', content: text });
    this.inputText = '';
    this.isTyping = true;

    // Handle "validate" intent locally
    if (text.toLowerCase().includes('validate') || text.toLowerCase().includes('check my')) {
      await this.runValidation();
      return;
    }

    try {
      // Build history (exclude system messages, cap at last 10)
      const history = this.messages.slice(-10).slice(0, -1); // all except the one we just added
      const { reply } = await this.aiService.chat(text, history);
      this.messages.push({ role: 'assistant', content: reply });
    } catch (err: any) {
      const msg = err?.error?.error ?? 'Sorry, I encountered an error. Please try again.';
      this.messages.push({ role: 'assistant', content: msg });
    } finally {
      this.isTyping = false;
      if (!this.isOpen) this.hasUnread = true;
    }
  }

  private async runValidation(): Promise<void> {
    try {
      const result = await this.aiService.validateForm(this.formData, this.formTitle);
      this.validationResult = result;
      const reply = result.isValid
        ? 'I reviewed your entries - everything looks good! '
        : `I found ${result.issues.length} issue(s). See the details above the input box.`;
      this.messages.push({ role: 'assistant', content: reply });
    } catch (err: any) {
      const msg = err?.error?.error ?? 'Could not validate the form right now. Please try again.';
      this.messages.push({ role: 'assistant', content: msg });
    } finally {
      this.isTyping = false;
      if (!this.isOpen) this.hasUnread = true;
    }
  }

  private scrollToBottom(): void {
    try {
      if (this.messageContainer) {
        this.messageContainer.nativeElement.scrollTop =
          this.messageContainer.nativeElement.scrollHeight;
      }
    } catch {}
  }
}

