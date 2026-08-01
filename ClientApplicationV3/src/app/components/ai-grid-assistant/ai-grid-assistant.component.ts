import {
  Component, Input, Output, EventEmitter,
  ElementRef, ViewChild, AfterViewChecked
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AIService, GridCommandResult } from '../../services/AI.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

export interface GridAction extends GridCommandResult {}

@Component({
  selector: 'app-ai-grid-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ai-grid-assistant.component.html',
})
export class AiGridAssistantComponent implements AfterViewChecked {
  /** Schema fields so the AI knows what columns exist */
  @Input() schema: { fieldName: string; label: string; type: string }[] = [];
  /** Current grid rows (parent passes first 50) */
  @Input() gridData: any[] = [];
  /** Form title for context */
  @Input() formTitle = '';

  /** Emitted when AI returns a structured action for the parent to execute */
  @Output() actionRequested = new EventEmitter<GridAction>();

  @ViewChild('msgContainer') private msgContainer?: ElementRef<HTMLDivElement>;

  isOpen = false;
  isTyping = false;
  hasUnread = false;
  inputText = '';

  messages: { role: 'user' | 'assistant' | 'action'; content: string; action?: GridAction }[] = [];

  starterPrompts = [
    'Insert a new record',
    'Edit a record',
    'Delete a record',
    'Search the grid',
    'Show documents for a record',
  ];

  constructor(
    private aiService: AIService,
    private toastr: ToastrNotificationService
  ) {}

  ngAfterViewChecked(): void {
    this.scrollToBottom();
  }

  toggleChat(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen) this.hasUnread = false;
  }

  clearChat(): void {
    this.messages = [];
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

    try {
      const result = await this.aiService.gridCommand(
        text,
        this.formTitle,
        this.schema,
        this.gridData
      );

      const replyText = result.message || this.intentToMessage(result.intent);
      this.messages.push({ role: 'action', content: replyText, action: result });

      if (result.intent !== 'unknown') {
        this.actionRequested.emit(result);
      }
    } catch (err: any) {
      const msg = err?.error?.error ?? 'Sorry, I could not process that command. Please try again.';
      this.messages.push({ role: 'assistant', content: msg });
    } finally {
      this.isTyping = false;
      if (!this.isOpen) this.hasUnread = true;
    }
  }

  intentIcon(intent: string): string {
    switch (intent) {
      case 'insert': return '➕';
      case 'edit':   return '✏️';
      case 'delete': return '🗑️';
      case 'showDocuments': return '📄';
      case 'search': return '🔍';
      default:       return '💡';
    }
  }

  private intentToMessage(intent: string): string {
    switch (intent) {
      case 'insert': return 'Opening a new record form with the values you described.';
      case 'edit':   return 'Opening the matching record for editing.';
      case 'delete': return 'Requesting confirmation to delete the matching record.';
      case 'showDocuments': return 'Opening documents for the matching record.';
      case 'search': return 'Filtering the grid with your search term.';
      default:       return "I couldn't understand that command. Try rephrasing.";
    }
  }

  private scrollToBottom(): void {
    try {
      if (this.msgContainer) {
        this.msgContainer.nativeElement.scrollTop =
          this.msgContainer.nativeElement.scrollHeight;
      }
    } catch {}
  }
}
