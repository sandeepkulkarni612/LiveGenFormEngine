import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { WhiteboardService } from '../../services/Whiteboard.service';
import { WhiteboardComponent } from './whiteboard.component';

describe('Whiteboard pointer input', () => {
  afterEach(() => vi.restoreAllMocks());

  function pointer(type: string, id: number, x: number, y: number, pointerType: string): Event {
    const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
    Object.defineProperties(event, {
      pointerId: { value: id },
      pointerType: { value: pointerType },
      isPrimary: { value: true }
    });
    return event;
  }

  async function setup() {
    vi.spyOn(WhiteboardComponent.prototype, 'ngOnInit').mockImplementation(() => {});
    vi.spyOn(WhiteboardComponent.prototype, 'ngAfterViewInit').mockResolvedValue();
    await TestBed.configureTestingModule({
      imports: [WhiteboardComponent],
      providers: [
        { provide: HttpClient, useValue: {} },
        { provide: AuthService, useValue: {} },
        { provide: EnvService, useValue: {} },
        { provide: PageTitleService, useValue: {} },
        { provide: ToastrNotificationService, useValue: {} },
        { provide: WhiteboardService, useValue: {} }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(WhiteboardComponent);
    const component = fixture.componentInstance;
    vi.spyOn(component, 'redrawAndSync').mockImplementation(() => {});
    fixture.detectChanges();
    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    canvas.setPointerCapture = vi.fn();
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      { left: 0, top: 0, width: canvas.width, height: canvas.height } as DOMRect
    );
    return { component, canvas, fixture };
  }

  it('shows the pen cursor only when the pen tool is selected', async () => {
    const { component, canvas, fixture } = await setup();
    expect(canvas.classList.contains('pen-cursor')).toBe(true);

    component.setTool('eraser');
    fixture.detectChanges();
    expect(canvas.classList.contains('pen-cursor')).toBe(false);
  });

  it.each(['pen', 'mouse'])('draws a %s stroke and ignores other pointers', async (pointerType) => {
    const { component, canvas } = await setup();
    canvas.dispatchEvent(pointer('pointerdown', 1, 10, 20, pointerType));
    canvas.dispatchEvent(pointer('pointermove', 2, 100, 100, 'touch'));
    canvas.dispatchEvent(pointer('pointerup', 2, 100, 100, 'touch'));
    canvas.dispatchEvent(pointer('pointermove', 1, 30, 40, pointerType));
    canvas.dispatchEvent(pointer('pointerup', 1, 30, 40, pointerType));

    expect(canvas.setPointerCapture).toHaveBeenCalledWith(1);
    expect(component.elements[0].points).toEqual([{ x: 10, y: 20 }, { x: 30, y: 40 }]);
    expect(component.drawing).toBe(false);
    expect(component.redrawAndSync).toHaveBeenCalledOnce();
  });

  it('finishes a cancelled pen stroke and allows another stroke', async () => {
    const { component, canvas } = await setup();
    canvas.dispatchEvent(pointer('pointerdown', 1, 10, 20, 'pen'));
    canvas.dispatchEvent(pointer('pointercancel', 1, 10, 20, 'pen'));
    canvas.dispatchEvent(pointer('lostpointercapture', 1, 10, 20, 'pen'));
    canvas.dispatchEvent(pointer('pointerdown', 2, 30, 40, 'pen'));
    canvas.dispatchEvent(pointer('pointerup', 2, 30, 40, 'pen'));

    expect(component.elements).toHaveLength(2);
    expect(component.redrawAndSync).toHaveBeenCalledTimes(2);
    expect(component.drawing).toBe(false);
  });

  it('scales stylus coordinates to the canvas drawing resolution', async () => {
    const { component, canvas } = await setup();
    vi.mocked(canvas.getBoundingClientRect).mockReturnValue(
      { left: 10, top: 20, width: canvas.width / 2, height: canvas.height / 2 } as DOMRect
    );
    canvas.dispatchEvent(pointer('pointerdown', 1, 30, 40, 'pen'));
    canvas.dispatchEvent(pointer('pointerup', 1, 30, 40, 'pen'));

    expect(component.elements[0].points).toEqual([{ x: 40, y: 40 }]);
  });
});
