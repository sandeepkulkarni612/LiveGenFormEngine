import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

interface ToolItem {
  id: number;
  name: string;
  description: string;
}

interface ToolCategory {
  title: string;
  items: ToolItem[];
}

interface ToolExample {
  input: string;
  action: string;
  output: string;
}

interface CronPattern {
  label: string;
  expression: string;
  meaning: string;
}

interface RegexSample {
  label: string;
  pattern: string;
  flags: string;
  text: string;
}

interface SqlBuilderSample {
  label: string;
  table: string;
  tableAlias: string;
  columns: string;
  distinct: boolean;
  dialect: 'postgres' | 'sqlserver';
  joinType: string;
  joinTable: string;
  joinAlias: string;
  joinOn: string;
  where: string;
  groupBy: string;
  having: string;
  orderBy: string;
  limit: string;
  offset: string;
}

@Component({
  selector: 'app-livegen-developer-tools',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="min-h-screen bg-linear-to-br from-slate-50 via-white to-orange-50 text-slate-800">
      <header class="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-6">
          <div>
            <h1 class="text-xl font-bold md:text-2xl">LiveGen Developer Tools</h1>
            <p class="text-xs text-slate-600 md:text-sm">Free developer tools suite with monetization-ready architecture.</p>
          </div>
          <a
            routerLink="/home"
            class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 md:text-sm">
            Back To Home
          </a>
        </div>
      </header>

      <main class="mx-auto max-w-7xl px-4 py-4 md:px-6">
        <section class="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <h2 class="text-lg font-bold text-emerald-900">Platform Model</h2>
          <p class="mt-1 text-xs text-emerald-800 md:text-sm">
            Free online platform containing useful tools for developers, with revenue from Google AdSense,
            Pro subscriptions, API plans, and affiliate revenue.
          </p>
          <div class="mt-2 grid gap-2 text-xs md:grid-cols-4">
            <div class="rounded border border-emerald-200 bg-white px-2 py-1.5">Google AdSense</div>
            <div class="rounded border border-emerald-200 bg-white px-2 py-1.5">Pro subscriptions</div>
            <div class="rounded border border-emerald-200 bg-white px-2 py-1.5">API plans</div>
            <div class="rounded border border-emerald-200 bg-white px-2 py-1.5">Affiliate revenue</div>
          </div>
        </section>

        <section class="grid h-[calc(100vh-220px)] min-h-[560px] gap-4 lg:grid-cols-[300px_1fr]">
          <aside class="overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <h3 class="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">Tool Catalog</h3>
            <div class="h-[calc(100%-28px)] space-y-3 overflow-y-auto pr-1">
              <div *ngFor="let category of categories" class="rounded-xl border border-slate-100 bg-slate-50 p-2">
                <div class="mb-1 text-xs font-bold uppercase tracking-wide text-slate-600">{{ category.title }}</div>
                <button
                  *ngFor="let item of category.items"
                  type="button"
                  (click)="selectTool(item.id)"
                  [class]="selectedToolId === item.id
                    ? 'mb-1 flex w-full items-start gap-2 rounded-lg border border-orange-300 bg-orange-50 px-2 py-2 text-left'
                    : 'mb-1 flex w-full items-start gap-2 rounded-lg border border-transparent bg-white px-2 py-2 text-left hover:border-slate-200 hover:bg-slate-100'">
                  <span class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold">{{ item.id }}</span>
                  <span>
                    <span class="block text-sm font-semibold">{{ item.name }}</span>
                    <span class="block text-xs text-slate-500">{{ item.description }}</span>
                  </span>
                </button>
              </div>
            </div>
          </aside>

          <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-3 border-b border-slate-200 pb-3">
              <h3 class="text-base font-bold md:text-lg">{{ currentTool?.name }}</h3>
              <p class="text-xs text-slate-600 md:text-sm">{{ currentTool?.description }}</p>
            </div>

            <div class="mb-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
              <h4 class="mb-1 text-xs font-bold uppercase tracking-wide text-sky-800">Usage Example</h4>
              <div class="grid gap-2 text-xs md:grid-cols-3 md:text-sm">
                <div class="rounded border border-sky-200 bg-white p-2">
                  <div class="mb-1 font-semibold text-sky-900">Input</div>
                  <div class="whitespace-pre-wrap text-slate-700">{{ currentToolExample.input }}</div>
                </div>
                <div class="rounded border border-sky-200 bg-white p-2">
                  <div class="mb-1 font-semibold text-sky-900">Action</div>
                  <div class="whitespace-pre-wrap text-slate-700">{{ currentToolExample.action }}</div>
                </div>
                <div class="rounded border border-sky-200 bg-white p-2">
                  <div class="mb-1 font-semibold text-sky-900">Expected Output</div>
                  <div class="whitespace-pre-wrap text-slate-700">{{ currentToolExample.output }}</div>
                </div>
              </div>
            </div>

            <div *ngIf="selectedToolId === 24 || selectedToolId === 25" class="mb-3 rounded-xl border border-violet-200 bg-violet-50 p-3">
              <h4 class="mb-2 text-xs font-bold uppercase tracking-wide text-violet-900">Cron Expression Details</h4>
              <div class="grid gap-2 text-xs text-slate-700 md:grid-cols-5">
                <div class="rounded border border-violet-200 bg-white p-2"><span class="font-semibold">Field 1</span><br />Minute (0-59)</div>
                <div class="rounded border border-violet-200 bg-white p-2"><span class="font-semibold">Field 2</span><br />Hour (0-23)</div>
                <div class="rounded border border-violet-200 bg-white p-2"><span class="font-semibold">Field 3</span><br />Day of month (1-31)</div>
                <div class="rounded border border-violet-200 bg-white p-2"><span class="font-semibold">Field 4</span><br />Month (1-12)</div>
                <div class="rounded border border-violet-200 bg-white p-2"><span class="font-semibold">Field 5</span><br />Day of week (0-6)</div>
              </div>
              <div class="mt-2 text-xs text-slate-700">
                Special tokens: <span class="font-semibold">*</span> any value,
                <span class="font-semibold">,</span> list,
                <span class="font-semibold">-</span> range,
                <span class="font-semibold">/</span> step.
              </div>

              <div class="mt-3">
                <div class="mb-2 text-xs font-semibold text-violet-900">Ready Patterns</div>
                <div class="space-y-2">
                  <div *ngFor="let p of cronReadyPatterns" class="rounded border border-violet-200 bg-white p-2">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div class="text-xs font-bold text-slate-800">{{ p.label }}</div>
                        <div class="font-mono text-xs text-violet-800">{{ p.expression }}</div>
                        <div class="text-xs text-slate-600">{{ p.meaning }}</div>
                      </div>
                      <button type="button" class="tool-btn" (click)="applyCronPattern(p.expression)">Use Pattern</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="h-[calc(100%-58px)] overflow-y-auto pr-1">
            <ng-container [ngSwitch]="selectedToolId">
              <div *ngSwitchCase="1" class="space-y-3">
                <textarea [(ngModel)]="jsonInput" rows="12" class="tool-textarea" placeholder="Paste JSON"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="formatJson()">Format</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(jsonOutput)">Copy</button>
                </div>
                <textarea class="tool-output" [value]="jsonOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="2" class="space-y-3">
                <textarea [(ngModel)]="jsonInput" rows="12" class="tool-textarea" placeholder="Paste JSON"></textarea>
                <button class="tool-btn" (click)="validateJson()">Validate</button>
                <textarea class="tool-output" [value]="jsonValidationResult" rows="4" readonly></textarea>
              </div>

              <div *ngSwitchCase="3" class="space-y-3">
                <textarea [(ngModel)]="jsonInput" rows="12" class="tool-textarea" placeholder="Paste JSON"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="minifyJson()">Minify</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(jsonOutput)">Copy</button>
                </div>
                <textarea class="tool-output" [value]="jsonOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="4" class="space-y-3">
                <input [(ngModel)]="className" class="tool-input" placeholder="Class name" />
                <textarea [(ngModel)]="jsonInput" rows="12" class="tool-textarea" placeholder="Paste JSON object"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="jsonToCSharp()">Generate C#</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(conversionOutput)">Copy</button>
                </div>
                <textarea class="tool-output" [value]="conversionOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="5" class="space-y-3">
                <input [(ngModel)]="interfaceName" class="tool-input" placeholder="Interface name" />
                <textarea [(ngModel)]="jsonInput" rows="12" class="tool-textarea" placeholder="Paste JSON object"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="jsonToTs()">Generate TypeScript</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(conversionOutput)">Copy</button>
                </div>
                <textarea class="tool-output" [value]="conversionOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="6" class="space-y-3">
                <textarea [(ngModel)]="sqlInput" rows="12" class="tool-textarea" placeholder="Paste SQL"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="formatSql()">Format SQL</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(sqlOutput)">Copy</button>
                </div>
                <textarea class="tool-output" [value]="sqlOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="7" class="space-y-3">
                <textarea [(ngModel)]="sqlInput" rows="12" class="tool-textarea" placeholder="Paste SQL"></textarea>
                <button class="tool-btn" (click)="minifySql()">Minify SQL</button>
                <textarea class="tool-output" [value]="sqlOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="8" class="space-y-3">
                <input [(ngModel)]="className" class="tool-input" placeholder="Model class name" />
                <textarea [(ngModel)]="sqlInput" rows="12" class="tool-textarea" placeholder="Paste CREATE TABLE or SELECT SQL"></textarea>
                <button class="tool-btn" (click)="sqlToCSharpModel()">Generate Model</button>
                <textarea class="tool-output" [value]="conversionOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="9" class="space-y-3">
                <div class="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-900">Query Samples</div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      *ngFor="let sample of sqlBuilderSamples"
                      type="button"
                      class="rounded border border-emerald-300 bg-white px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      (click)="applySqlBuilderSample(sample)">
                      {{ sample.label }}
                    </button>
                  </div>
                </div>

                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Advanced Query Builder</div>
                  <div class="grid gap-2 md:grid-cols-2">
                    <input [(ngModel)]="queryTable" class="tool-input" placeholder="Base table (required)" />
                    <input [(ngModel)]="queryTableAlias" class="tool-input" placeholder="Base table alias (optional)" />
                    <input [(ngModel)]="queryColumns" class="tool-input md:col-span-2" placeholder="Columns (e.g. u.id, u.name, sum(o.total) as total)" />
                    <label class="flex items-center gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                      <input type="checkbox" [(ngModel)]="queryDistinct" />
                      Use DISTINCT
                    </label>
                    <select [(ngModel)]="queryDialect" class="tool-input">
                      <option value="postgres">PostgreSQL / MySQL</option>
                      <option value="sqlserver">SQL Server</option>
                    </select>
                  </div>
                </div>

                <div class="rounded-xl border border-sky-200 bg-sky-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-sky-800">Join</div>
                  <div class="grid gap-2 md:grid-cols-2">
                    <select [(ngModel)]="queryJoinType" class="tool-input">
                      <option value="">No Join</option>
                      <option value="INNER JOIN">INNER JOIN</option>
                      <option value="LEFT JOIN">LEFT JOIN</option>
                      <option value="RIGHT JOIN">RIGHT JOIN</option>
                      <option value="FULL JOIN">FULL JOIN</option>
                    </select>
                    <input [(ngModel)]="queryJoinTable" class="tool-input" placeholder="Join table" />
                    <input [(ngModel)]="queryJoinAlias" class="tool-input" placeholder="Join alias (optional)" />
                    <input [(ngModel)]="queryJoinOn" class="tool-input" placeholder="Join ON condition (e.g. u.id = o.user_id)" />
                  </div>
                </div>

                <div class="grid gap-2 md:grid-cols-2">
                  <input [(ngModel)]="queryWhere" class="tool-input md:col-span-2" placeholder="WHERE condition" />
                  <input [(ngModel)]="queryGroupBy" class="tool-input" placeholder="GROUP BY columns" />
                  <input [(ngModel)]="queryHaving" class="tool-input" placeholder="HAVING condition" />
                  <input [(ngModel)]="queryOrder" class="tool-input" placeholder="ORDER BY clause" />
                  <div class="grid grid-cols-2 gap-2">
                    <input [(ngModel)]="queryLimit" class="tool-input" placeholder="Limit / Top" />
                    <input [(ngModel)]="queryOffset" class="tool-input" placeholder="Offset (optional)" />
                  </div>
                </div>

                <div class="flex flex-wrap gap-2">
                  <button class="tool-btn" (click)="buildSqlQuery()">Build Query</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(sqlOutput)">Copy Query</button>
                </div>
                <textarea class="tool-output" [value]="sqlOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="10" class="space-y-3">
                <textarea [(ngModel)]="sqlInput" rows="10" class="tool-textarea" placeholder="Paste SELECT query"></textarea>
                <button class="tool-btn" (click)="sqlToJsonTemplate()">Generate JSON Template</button>
                <textarea class="tool-output" [value]="conversionOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="11" class="space-y-3">
                <textarea [(ngModel)]="plainText" rows="8" class="tool-textarea" placeholder="Text to encode"></textarea>
                <button class="tool-btn" (click)="base64Encode()">Encode</button>
                <textarea class="tool-output" [value]="encodingOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="12" class="space-y-3">
                <textarea [(ngModel)]="plainText" rows="8" class="tool-textarea" placeholder="Base64 text"></textarea>
                <button class="tool-btn" (click)="base64Decode()">Decode</button>
                <textarea class="tool-output" [value]="encodingOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="13" class="space-y-3">
                <textarea [(ngModel)]="plainText" rows="8" class="tool-textarea" placeholder="URL text"></textarea>
                <button class="tool-btn" (click)="urlEncode()">Encode</button>
                <textarea class="tool-output" [value]="encodingOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="14" class="space-y-3">
                <textarea [(ngModel)]="plainText" rows="8" class="tool-textarea" placeholder="Encoded URL"></textarea>
                <button class="tool-btn" (click)="urlDecode()">Decode</button>
                <textarea class="tool-output" [value]="encodingOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="15" class="space-y-3">
                <textarea [(ngModel)]="plainText" rows="8" class="tool-textarea" placeholder="HTML text"></textarea>
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="htmlEncode()">Encode</button>
                  <button class="tool-btn" (click)="htmlDecode()">Decode</button>
                </div>
                <textarea class="tool-output" [value]="encodingOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="16" class="space-y-3">
                <button class="tool-btn" (click)="generateUuid()">Generate UUID</button>
                <textarea class="tool-output" [value]="devOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchCase="17" class="space-y-3">
                <button class="tool-btn" (click)="generateGuid()">Generate GUID</button>
                <textarea class="tool-output" [value]="devOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchCase="18" class="space-y-3">
                <select [(ngModel)]="hashAlgorithm" class="tool-input">
                  <option value="SHA-256">SHA-256</option>
                  <option value="SHA-384">SHA-384</option>
                  <option value="SHA-512">SHA-512</option>
                </select>
                <textarea [(ngModel)]="plainText" rows="6" class="tool-textarea" placeholder="Text to hash"></textarea>
                <button class="tool-btn" (click)="generateHash()">Generate Hash</button>
                <textarea class="tool-output" [value]="devOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="19" class="space-y-3">
                <textarea [(ngModel)]="jwtInput" rows="6" class="tool-textarea" placeholder="Paste JWT token"></textarea>
                <button class="tool-btn" (click)="decodeJwt()">Decode JWT</button>
                <textarea class="tool-output" [value]="devOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="20" class="space-y-3">
                <div class="rounded-xl border border-indigo-200 bg-indigo-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-indigo-900">Regex Samples</div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      *ngFor="let sample of regexSamples"
                      type="button"
                      class="rounded border border-indigo-300 bg-white px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      (click)="applyRegexSample(sample)">
                      {{ sample.label }}
                    </button>
                  </div>
                </div>

                <input [(ngModel)]="regexPattern" class="tool-input" placeholder="Regex pattern (without slashes)" />
                <input [(ngModel)]="regexFlags" class="tool-input" placeholder="Flags (e.g. gim)" />
                <textarea [(ngModel)]="regexTestText" rows="8" class="tool-textarea" placeholder="Test text"></textarea>

                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Pattern Builder Help</div>
                  <div class="grid gap-2 text-xs md:grid-cols-2">
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">\\d</span> digit (0-9)</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">\\w</span> word char (a-z, A-Z, 0-9, _)</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">.</span> any character</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">+</span> one or more</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">*</span> zero or more</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">?</span> optional / non-greedy modifier</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">^</span> start of string</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">$</span> end of string</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">[abc]</span> any one of listed chars</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">(a|b)</span> alternation (a or b)</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">(group)</span> capture group</div>
                    <div class="rounded border border-slate-200 bg-white p-2"><span class="font-semibold">(?:group)</span> non-capturing group</div>
                  </div>
                  <div class="mt-2 text-xs text-slate-700">
                    Flags: <span class="font-semibold">g</span> global, <span class="font-semibold">i</span> case-insensitive,
                    <span class="font-semibold">m</span> multiline, <span class="font-semibold">s</span> dotall, <span class="font-semibold">u</span> unicode.
                  </div>
                </div>

                <div class="flex flex-wrap gap-2">
                  <button class="tool-btn" (click)="testRegex()">Run Regex</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(regexPattern)">Copy Pattern</button>
                  <button class="tool-btn tool-btn-muted" (click)="copyText(devOutput)">Copy Output</button>
                </div>
                <textarea class="tool-output" [value]="devOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="21" class="space-y-3">
                <input [(ngModel)]="unixInput" class="tool-input" placeholder="Unix timestamp" />
                <input [(ngModel)]="dateInput" type="datetime-local" class="tool-input" />
                <div class="flex gap-2">
                  <button class="tool-btn" (click)="unixToDate()">Unix -> Date</button>
                  <button class="tool-btn" (click)="dateToUnix()">Date -> Unix</button>
                </div>
                <textarea class="tool-output" [value]="dateOutput" rows="6" readonly></textarea>
              </div>

              <div *ngSwitchCase="22" class="space-y-3">
                <input [(ngModel)]="dateDiffStart" type="date" class="tool-input" />
                <input [(ngModel)]="dateDiffEnd" type="date" class="tool-input" />
                <button class="tool-btn" (click)="calculateDateDiff()">Calculate Difference</button>
                <textarea class="tool-output" [value]="dateOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchCase="23" class="space-y-3">
                <input [(ngModel)]="timezoneDateTime" type="datetime-local" class="tool-input" />
                <select [(ngModel)]="fromTimezone" class="tool-input">
                  <option *ngFor="let tz of timezones" [value]="tz">{{ tz }}</option>
                </select>
                <select [(ngModel)]="toTimezone" class="tool-input">
                  <option *ngFor="let tz of timezones" [value]="tz">{{ tz }}</option>
                </select>
                <button class="tool-btn" (click)="convertTimezone()">Convert Timezone</button>
                <textarea class="tool-output" [value]="dateOutput" rows="7" readonly></textarea>
              </div>

              <div *ngSwitchCase="24" class="space-y-3">
                <input [(ngModel)]="cronMinute" class="tool-input" placeholder="Minute (* or 0-59)" />
                <input [(ngModel)]="cronHour" class="tool-input" placeholder="Hour (* or 0-23)" />
                <input [(ngModel)]="cronDayMonth" class="tool-input" placeholder="Day of month (* or 1-31)" />
                <input [(ngModel)]="cronMonth" class="tool-input" placeholder="Month (* or 1-12)" />
                <input [(ngModel)]="cronDayWeek" class="tool-input" placeholder="Day of week (* or 0-6)" />
                <button class="tool-btn" (click)="generateCron()">Generate Cron</button>
                <textarea class="tool-output" [value]="dateOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchCase="25" class="space-y-3">
                <input [(ngModel)]="cronExpression" class="tool-input" placeholder="Cron expression" />
                <button class="tool-btn" (click)="validateCron()">Validate Cron</button>
                <textarea class="tool-output" [value]="dateOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchCase="26" class="space-y-3">
                <textarea [(ngModel)]="webInput" rows="12" class="tool-textarea" placeholder="Paste HTML"></textarea>
                <button class="tool-btn" (click)="formatHtml()">Format HTML</button>
                <textarea class="tool-output" [value]="webOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="27" class="space-y-3">
                <textarea [(ngModel)]="webInput" rows="12" class="tool-textarea" placeholder="Paste CSS"></textarea>
                <button class="tool-btn" (click)="formatCss()">Format CSS</button>
                <textarea class="tool-output" [value]="webOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="28" class="space-y-3">
                <textarea [(ngModel)]="webInput" rows="12" class="tool-textarea" placeholder="Paste JavaScript"></textarea>
                <button class="tool-btn" (click)="formatJs()">Format JavaScript</button>
                <textarea class="tool-output" [value]="webOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="29" class="space-y-3">
                <textarea [(ngModel)]="webInput" rows="12" class="tool-textarea" placeholder="Paste HTML"></textarea>
                <button class="tool-btn" (click)="htmlToMarkdown()">Convert To Markdown</button>
                <textarea class="tool-output" [value]="webOutput" rows="8" readonly></textarea>
              </div>

              <div *ngSwitchCase="30" class="space-y-3">
                <input [(ngModel)]="colorInput" class="tool-input" placeholder="Color (hex/rgb/hsl)" />
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-700">Live Color Preview</div>
                  <div class="flex items-center gap-3">
                    <div
                      class="h-12 w-16 rounded-md border border-slate-300"
                      [style.background]="getColorPreviewValue()">
                    </div>
                    <div class="text-xs text-slate-600">
                      <div>Input: <span class="font-mono text-slate-800">{{ colorInput || '-' }}</span></div>
                      <div>Status: <span class="font-semibold" [class.text-emerald-700]="isValidColorInput()" [class.text-rose-700]="!isValidColorInput()">{{ isValidColorInput() ? 'Valid color' : 'Invalid color' }}</span></div>
                    </div>
                  </div>
                </div>

                <div class="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div class="mb-2 text-xs font-bold uppercase tracking-wide text-amber-800">Lighting Sample Colors</div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      *ngFor="let sample of lightingSampleColors"
                      type="button"
                      class="flex items-center gap-2 rounded border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-amber-100"
                      (click)="applySampleColor(sample)">
                      <span class="inline-block h-4 w-4 rounded border border-slate-300" [style.background]="sample"></span>
                      <span class="font-mono">{{ sample }}</span>
                    </button>
                  </div>
                </div>
                <button class="tool-btn" (click)="convertColor()">Convert Color</button>
                <textarea class="tool-output" [value]="webOutput" rows="5" readonly></textarea>
              </div>

              <div *ngSwitchDefault class="tool-output">Choose a tool from the left panel.</div>
            </ng-container>
            </div>
          </section>
        </section>
      </main>
    </div>
  `,
  styles: [
    `
      :host { display: block; }
      .tool-input {
        width: 100%;
        border: 1px solid rgb(203 213 225);
        border-radius: 0.5rem;
        padding: 0.55rem 0.7rem;
        font-size: 0.9rem;
        background: white;
      }
      .tool-textarea {
        width: 100%;
        border: 1px solid rgb(203 213 225);
        border-radius: 0.6rem;
        padding: 0.65rem 0.75rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
        font-size: 0.82rem;
        background: rgb(248 250 252);
      }
      .tool-btn {
        border: 1px solid rgb(249 115 22);
        background: rgb(249 115 22);
        color: white;
        border-radius: 0.5rem;
        font-size: 0.85rem;
        font-weight: 600;
        padding: 0.45rem 0.75rem;
      }
      .tool-btn:hover { background: rgb(234 88 12); }
      .tool-btn-muted {
        border-color: rgb(148 163 184);
        background: white;
        color: rgb(30 41 59);
      }
      .tool-btn-muted:hover { background: rgb(241 245 249); }
      .tool-output {
        width: 100%;
        border: 1px solid rgb(203 213 225);
        border-radius: 0.6rem;
        background: rgb(248 250 252);
        padding: 0.75rem;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, Liberation Mono, Courier New, monospace;
        font-size: 0.8rem;
        min-height: 2.5rem;
        resize: vertical;
      }
    `
  ]
})
export class LivegenDeveloperToolsComponent {
  selectedToolId = 1;

  jsonInput = '{\n  "name": "LiveGen",\n  "version": 1,\n  "active": true\n}';
  jsonOutput = '';
  jsonValidationResult = '';

  className = 'GeneratedModel';
  interfaceName = 'GeneratedType';
  conversionOutput = '';

  sqlInput = 'select id, first_name, created_at from users where is_active = 1 order by created_at desc';
  sqlOutput = '';
  queryTable = 'users';
  queryTableAlias = 'u';
  queryColumns = 'id, name, email';
  queryDistinct = false;
  queryDialect: 'postgres' | 'sqlserver' = 'postgres';
  queryJoinType = '';
  queryJoinTable = '';
  queryJoinAlias = '';
  queryJoinOn = '';
  queryWhere = 'is_active = 1';
  queryGroupBy = '';
  queryHaving = '';
  queryOrder = 'created_at desc';
  queryLimit = '100';
  queryOffset = '';

  readonly sqlBuilderSamples: SqlBuilderSample[] = [
    {
      label: 'Basic Active Users',
      table: 'users',
      tableAlias: 'u',
      columns: 'u.id, u.name, u.email, u.created_at',
      distinct: false,
      dialect: 'postgres',
      joinType: '',
      joinTable: '',
      joinAlias: '',
      joinOn: '',
      where: 'u.is_active = 1',
      groupBy: '',
      having: '',
      orderBy: 'u.created_at DESC',
      limit: '50',
      offset: '0'
    },
    {
      label: 'Users With Orders (Join)',
      table: 'users',
      tableAlias: 'u',
      columns: 'u.id, u.name, o.order_no, o.total_amount',
      distinct: false,
      dialect: 'postgres',
      joinType: 'LEFT JOIN',
      joinTable: 'orders',
      joinAlias: 'o',
      joinOn: 'u.id = o.user_id',
      where: 'o.order_date >= CURRENT_DATE - INTERVAL \"30 days\"',
      groupBy: '',
      having: '',
      orderBy: 'o.order_date DESC',
      limit: '100',
      offset: '0'
    },
    {
      label: 'Sales Aggregate',
      table: 'orders',
      tableAlias: 'o',
      columns: 'o.sales_rep_id, COUNT(*) AS order_count, SUM(o.total_amount) AS gross_sales',
      distinct: false,
      dialect: 'postgres',
      joinType: '',
      joinTable: '',
      joinAlias: '',
      joinOn: '',
      where: 'o.status = \"Completed\"',
      groupBy: 'o.sales_rep_id',
      having: 'SUM(o.total_amount) > 10000',
      orderBy: 'gross_sales DESC',
      limit: '25',
      offset: '0'
    },
    {
      label: 'SQL Server Paging',
      table: 'audit_log',
      tableAlias: 'a',
      columns: 'a.id, a.action_name, a.user_name, a.created_at',
      distinct: false,
      dialect: 'sqlserver',
      joinType: '',
      joinTable: '',
      joinAlias: '',
      joinOn: '',
      where: 'a.is_deleted = 0',
      groupBy: '',
      having: '',
      orderBy: 'a.created_at DESC',
      limit: '20',
      offset: '40'
    },
    {
      label: 'Distinct Categories',
      table: 'products',
      tableAlias: 'p',
      columns: 'p.category_name',
      distinct: true,
      dialect: 'postgres',
      joinType: '',
      joinTable: '',
      joinAlias: '',
      joinOn: '',
      where: 'p.is_active = true',
      groupBy: '',
      having: '',
      orderBy: 'p.category_name ASC',
      limit: '200',
      offset: '0'
    }
  ];

  plainText = 'LiveGen';
  encodingOutput = '';

  devOutput = '';
  hashAlgorithm: 'SHA-256' | 'SHA-384' | 'SHA-512' = 'SHA-256';
  jwtInput = '';
  regexPattern = '\\b\\w+@\\w+\\.\\w+\\b';
  regexFlags = 'g';
  regexTestText = 'Contact support@livegentechnologies.com and admin@example.com';
  readonly regexSamples: RegexSample[] = [
    {
      label: 'Email Finder',
      pattern: '\\b[\\w.%+-]+@[\\w.-]+\\.[A-Za-z]{2,}\\b',
      flags: 'g',
      text: 'Mail us at support@livegentechnologies.com or admin@example.org'
    },
    {
      label: 'Phone Number',
      pattern: '(?:\\+91[-\\s]?)?[6-9]\\d{9}',
      flags: 'g',
      text: 'Primary +91 9975263368, backup 9123456789'
    },
    {
      label: 'IPv4 Address',
      pattern: '\\b(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)(?:\\.(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)){3}\\b',
      flags: 'g',
      text: 'Allowed IPs: 192.168.1.20 and 10.0.0.15'
    },
    {
      label: 'Date YYYY-MM-DD',
      pattern: '\\b(19|20)\\d\\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])\\b',
      flags: 'g',
      text: 'Release dates: 2026-08-22 and 2025-12-01'
    },
    {
      label: 'Hex Color',
      pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b',
      flags: 'g',
      text: 'Theme colors are #0ea5e9, #fff and #1f2937'
    }
  ];

  unixInput = '';
  dateInput = '';
  dateDiffStart = '';
  dateDiffEnd = '';
  timezoneDateTime = '';
  fromTimezone = 'UTC';
  toTimezone = 'Asia/Kolkata';
  timezones: string[] = this.getTimezones();
  dateOutput = '';

  cronMinute = '*';
  cronHour = '*';
  cronDayMonth = '*';
  cronMonth = '*';
  cronDayWeek = '*';
  cronExpression = '* * * * *';

  webInput = '';
  webOutput = '';
  colorInput = '#0ea5e9';
  readonly lightingSampleColors: string[] = [
    '#FFF176',
    '#FFD54F',
    '#FFB74D',
    '#FF8A65',
    '#4FC3F7',
    '#80DEEA',
    '#A5D6A7',
    '#CE93D8',
    'rgb(255, 245, 157)',
    'hsl(50, 100%, 80%)'
  ];

  readonly toolExamples: Record<number, ToolExample> = {
    1: { input: '{"name":"A","age":28}', action: 'Click Format', output: 'Indented JSON with line breaks.' },
    2: { input: '{"name":"A",}', action: 'Click Validate', output: 'Invalid JSON with parser message.' },
    3: { input: '{ "x": 1, "y": true }', action: 'Click Minify', output: '{"x":1,"y":true}' },
    4: { input: '{"id":1,"name":"John"}', action: 'Set class name and click Generate C#', output: 'public class with typed properties.' },
    5: { input: '{"id":1,"active":true}', action: 'Set interface name and click Generate TypeScript', output: 'export interface with key types.' },
    6: { input: 'select id,name from users where active=1', action: 'Click Format SQL', output: 'SQL arranged into readable lines.' },
    7: { input: 'SELECT  id,   name   FROM users', action: 'Click Minify SQL', output: 'SELECT id, name FROM users' },
    8: { input: 'CREATE TABLE users(id int, email varchar(100))', action: 'Click Generate Model', output: 'C# model class from SQL columns.' },
    9: { input: 'table=users alias=u, join=orders o on u.id=o.user_id', action: 'Fill advanced query fields and click Build Query', output: 'Generated SQL with DISTINCT/JOIN/WHERE/GROUP/HAVING/ORDER/LIMIT.' },
    10: { input: 'SELECT id, amount, created_at FROM invoice', action: 'Click Generate JSON Template', output: '[{"id":0,"amount":0,"created_at":"..."}]' },
    11: { input: 'LiveGen', action: 'Click Encode', output: 'TGl2ZUdlbg==' },
    12: { input: 'TGl2ZUdlbg==', action: 'Click Decode', output: 'LiveGen' },
    13: { input: 'a+b test@x.com', action: 'Click Encode', output: 'a%2Bb%20test%40x.com' },
    14: { input: 'a%2Bb%20test%40x.com', action: 'Click Decode', output: 'a+b test@x.com' },
    15: { input: '<h1>Hello</h1>', action: 'Click Encode or Decode', output: '&lt;h1&gt;Hello&lt;/h1&gt; or original HTML' },
    16: { input: 'No input required', action: 'Click Generate UUID', output: 'RFC UUID like 123e4567-e89b-12d3-a456-426614174000' },
    17: { input: 'No input required', action: 'Click Generate GUID', output: 'Uppercase GUID value.' },
    18: { input: 'password123', action: 'Choose SHA and click Generate Hash', output: 'Hex digest hash string.' },
    19: { input: 'eyJ...<jwt>...abc', action: 'Click Decode JWT', output: 'Decoded header and payload JSON.' },
    20: { input: 'pattern=\\b\\d+\\b, text=Order 100 and 250', action: 'Click Run Regex', output: 'Match list with index positions.' },
    21: { input: 'unix=1735689600 or date=2026-01-01T00:00', action: 'Convert in either direction', output: 'Unix seconds/ms and datetime.' },
    22: { input: 'start=2026-01-01, end=2026-01-10', action: 'Click Calculate Difference', output: '9 day(s), 0 hour(s), 0 minute(s)' },
    23: { input: 'datetime + from/to timezone', action: 'Click Convert Timezone', output: 'Same moment shown in both zones.' },
    24: { input: 'Minute=0, Hour=9, Day=*, Month=*, Weekday=1-5', action: 'Click Generate Cron', output: '0 9 * * 1-5' },
    25: { input: '0 0 * * *', action: 'Click Validate Cron', output: 'Cron expression looks valid.' },
    26: { input: '<div><span>Hello</span></div>', action: 'Click Format HTML', output: 'Indented HTML tree.' },
    27: { input: 'body{color:red;margin:0;}', action: 'Click Format CSS', output: 'Readable CSS with braces/lines.' },
    28: { input: 'function x(){return 1;}', action: 'Click Format JavaScript', output: 'Readable JS block formatting.' },
    29: { input: '<h1>Title</h1><p>text</p>', action: 'Click Convert To Markdown', output: '# Title\n\ntext' },
    30: { input: '#0ea5e9 or rgb(14,165,233)', action: 'Click Convert Color', output: 'HEX, RGB, and HSL representations.' }
  };

  readonly cronReadyPatterns: CronPattern[] = [
    { label: 'Every minute', expression: '* * * * *', meaning: 'Runs once every minute.' },
    { label: 'Every 5 minutes', expression: '*/5 * * * *', meaning: 'Runs every 5 minutes.' },
    { label: 'Hourly at minute 0', expression: '0 * * * *', meaning: 'Runs at the start of every hour.' },
    { label: 'Daily at midnight', expression: '0 0 * * *', meaning: 'Runs every day at 00:00.' },
    { label: 'Daily at 9:30 AM', expression: '30 9 * * *', meaning: 'Runs every day at 09:30.' },
    { label: 'Weekdays at 9 AM', expression: '0 9 * * 1-5', meaning: 'Runs Monday to Friday at 09:00.' },
    { label: 'Monthly first day', expression: '0 0 1 * *', meaning: 'Runs on day 1 of each month.' },
    { label: 'Every Sunday at 2 AM', expression: '0 2 * * 0', meaning: 'Runs weekly on Sunday at 02:00.' }
  ];

  readonly categories: ToolCategory[] = [
    {
      title: 'JSON',
      items: [
        { id: 1, name: 'JSON Formatter', description: 'Pretty print JSON with indentation.' },
        { id: 2, name: 'JSON Validator', description: 'Validate JSON structure.' },
        { id: 3, name: 'JSON Minifier', description: 'Compact JSON to one line.' },
        { id: 4, name: 'JSON -> C# Class', description: 'Generate C# classes from JSON.' },
        { id: 5, name: 'JSON -> TypeScript Interface', description: 'Generate TypeScript interfaces from JSON.' }
      ]
    },
    {
      title: 'SQL',
      items: [
        { id: 6, name: 'SQL Formatter', description: 'Make SQL easier to read.' },
        { id: 7, name: 'SQL Minifier', description: 'Remove extra spaces and new lines.' },
        { id: 8, name: 'SQL -> C# Model', description: 'Generate C# model from SQL fields.' },
        { id: 9, name: 'SQL Query Builder', description: 'Build SELECT query with form inputs.' },
        { id: 10, name: 'SQL JSON Generator', description: 'Generate JSON template from SELECT columns.' }
      ]
    },
    {
      title: 'Encoding',
      items: [
        { id: 11, name: 'Base64 Encoder', description: 'Encode text as Base64.' },
        { id: 12, name: 'Base64 Decoder', description: 'Decode Base64 to text.' },
        { id: 13, name: 'URL Encoder', description: 'Encode URL components.' },
        { id: 14, name: 'URL Decoder', description: 'Decode URL components.' },
        { id: 15, name: 'HTML Encoder/Decoder', description: 'Convert HTML entities.' }
      ]
    },
    {
      title: 'Developer',
      items: [
        { id: 16, name: 'UUID Generator', description: 'Generate RFC style UUID.' },
        { id: 17, name: 'GUID Generator', description: 'Generate GUID format value.' },
        { id: 18, name: 'Hash Generator', description: 'Create SHA hashes.' },
        { id: 19, name: 'JWT Decoder', description: 'Decode JWT header and payload.' },
        { id: 20, name: 'Regex Tester', description: 'Test regex pattern and matches.' }
      ]
    },
    {
      title: 'Date/time',
      items: [
        { id: 21, name: 'Unix Timestamp Converter', description: 'Convert timestamp and datetime.' },
        { id: 22, name: 'Date Difference Calculator', description: 'Find days/hours/minutes between dates.' },
        { id: 23, name: 'Timezone Converter', description: 'Show same datetime across timezones.' },
        { id: 24, name: 'Cron Expression Generator', description: 'Build cron expression by fields.' },
        { id: 25, name: 'Cron Expression Validator', description: 'Validate cron syntax quickly.' }
      ]
    },
    {
      title: 'Web',
      items: [
        { id: 26, name: 'HTML Formatter', description: 'Indent HTML content.' },
        { id: 27, name: 'CSS Formatter', description: 'Indent CSS blocks.' },
        { id: 28, name: 'JavaScript Formatter', description: 'Indent JavaScript blocks.' },
        { id: 29, name: 'HTML -> Markdown', description: 'Convert simple HTML to Markdown.' },
        { id: 30, name: 'Color Converter', description: 'Convert HEX/RGB/HSL formats.' }
      ]
    }
  ];

  get currentTool(): ToolItem | null {
    for (const category of this.categories) {
      const found = category.items.find((x) => x.id === this.selectedToolId);
      if (found) return found;
    }
    return null;
  }

  get currentToolExample(): ToolExample {
    return this.toolExamples[this.selectedToolId] || {
      input: 'Enter sample input for this tool.',
      action: 'Run the tool action button.',
      output: 'Tool-specific formatted/converted result.'
    };
  }

  selectTool(id: number): void {
    this.selectedToolId = id;
  }

  applyCronPattern(expression: string): void {
    const cron = String(expression || '').trim();
    if (!cron) return;

    this.cronExpression = cron;
    const parts = cron.split(/\s+/);
    if (parts.length >= 5) {
      this.cronMinute = parts[0] || '*';
      this.cronHour = parts[1] || '*';
      this.cronDayMonth = parts[2] || '*';
      this.cronMonth = parts[3] || '*';
      this.cronDayWeek = parts[4] || '*';
    }

    this.dateOutput = `Applied ready pattern: ${cron}`;
  }

  applySqlBuilderSample(sample: SqlBuilderSample): void {
    if (!sample) return;

    this.queryTable = sample.table;
    this.queryTableAlias = sample.tableAlias;
    this.queryColumns = sample.columns;
    this.queryDistinct = sample.distinct;
    this.queryDialect = sample.dialect;
    this.queryJoinType = sample.joinType;
    this.queryJoinTable = sample.joinTable;
    this.queryJoinAlias = sample.joinAlias;
    this.queryJoinOn = sample.joinOn;
    this.queryWhere = sample.where;
    this.queryGroupBy = sample.groupBy;
    this.queryHaving = sample.having;
    this.queryOrder = sample.orderBy;
    this.queryLimit = sample.limit;
    this.queryOffset = sample.offset;
    this.sqlOutput = `Sample loaded: ${sample.label}`;
  }

  applyRegexSample(sample: RegexSample): void {
    if (!sample) return;
    this.regexPattern = sample.pattern;
    this.regexFlags = sample.flags;
    this.regexTestText = sample.text;
    this.devOutput = `Sample loaded: ${sample.label}`;
  }

  copyText(value: string): void {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
  }

  formatJson(): void {
    try {
      this.jsonOutput = JSON.stringify(JSON.parse(this.jsonInput), null, 2);
    } catch (error: any) {
      this.jsonOutput = `Invalid JSON: ${error?.message || 'Unknown error'}`;
    }
  }

  validateJson(): void {
    try {
      JSON.parse(this.jsonInput);
      this.jsonValidationResult = 'Valid JSON';
    } catch (error: any) {
      this.jsonValidationResult = `Invalid JSON: ${error?.message || 'Unknown error'}`;
    }
  }

  minifyJson(): void {
    try {
      this.jsonOutput = JSON.stringify(JSON.parse(this.jsonInput));
    } catch (error: any) {
      this.jsonOutput = `Invalid JSON: ${error?.message || 'Unknown error'}`;
    }
  }

  jsonToCSharp(): void {
    try {
      const parsed = JSON.parse(this.jsonInput);
      const root = this.toPascalCase(this.className || 'GeneratedModel');
      const lines: string[] = [];
      this.buildCSharpClass(root, parsed, lines, new Set<string>());
      this.conversionOutput = lines.join('\n\n');
    } catch (error: any) {
      this.conversionOutput = `Invalid JSON: ${error?.message || 'Unknown error'}`;
    }
  }

  jsonToTs(): void {
    try {
      const parsed = JSON.parse(this.jsonInput);
      const root = this.toPascalCase(this.interfaceName || 'GeneratedType');
      const lines: string[] = [];
      this.buildTsInterface(root, parsed, lines, new Set<string>());
      this.conversionOutput = lines.join('\n\n');
    } catch (error: any) {
      this.conversionOutput = `Invalid JSON: ${error?.message || 'Unknown error'}`;
    }
  }

  formatSql(): void {
    const raw = this.sqlInput || '';
    let formatted = raw.replace(/\s+/g, ' ').trim();
    const keywords = [
      'SELECT', 'FROM', 'WHERE', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT',
      'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'FULL JOIN', 'JOIN', 'ON',
      'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE TABLE'
    ];

    for (const keyword of keywords.sort((a, b) => b.length - a.length)) {
      const pattern = new RegExp(`\\b${keyword.replace(/ /g, '\\s+')}\\b`, 'ig');
      formatted = formatted.replace(pattern, `\n${keyword}`);
    }

    formatted = formatted
      .replace(/\n\s*,\s*/g, ',\n  ')
      .replace(/\n{2,}/g, '\n')
      .trim();

    this.sqlOutput = formatted;
  }

  minifySql(): void {
    this.sqlOutput = (this.sqlInput || '')
      .replace(/--.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  sqlToCSharpModel(): void {
    const className = this.toPascalCase(this.className || 'SqlModel');
    const columns = this.extractSqlColumns(this.sqlInput || '');
    if (!columns.length) {
      this.conversionOutput = 'No SQL columns found.';
      return;
    }

    const props = columns.map((col) => {
      const propName = this.toPascalCase(col.name);
      const type = this.mapSqlTypeToCSharp(col.type);
      return `    public ${type} ${propName} { get; set; }`;
    }).join('\n');

    this.conversionOutput = `public class ${className}\n{\n${props}\n}`;
  }

  buildSqlQuery(): void {
    const table = (this.queryTable || '').trim();
    if (!table) {
      this.sqlOutput = 'Table name is required.';
      return;
    }

    const columns = (this.queryColumns || '').trim() || '*';
    const baseAlias = (this.queryTableAlias || '').trim();
    const distinct = !!this.queryDistinct;
    const joinType = (this.queryJoinType || '').trim();
    const joinTable = (this.queryJoinTable || '').trim();
    const joinAlias = (this.queryJoinAlias || '').trim();
    const joinOn = (this.queryJoinOn || '').trim();
    const where = (this.queryWhere || '').trim();
    const groupBy = (this.queryGroupBy || '').trim();
    const having = (this.queryHaving || '').trim();
    const order = (this.queryOrder || '').trim();
    const limit = (this.queryLimit || '').trim();
    const offset = (this.queryOffset || '').trim();
    const dialect = this.queryDialect;

    const selectHead = dialect === 'sqlserver' && limit ? `SELECT ${distinct ? 'DISTINCT ' : ''}TOP (${limit}) ${columns}` : `SELECT ${distinct ? 'DISTINCT ' : ''}${columns}`;
    let query = `${selectHead} FROM ${table}${baseAlias ? ` ${baseAlias}` : ''}`;

    if (joinType && joinTable) {
      query += ` ${joinType} ${joinTable}${joinAlias ? ` ${joinAlias}` : ''}`;
      if (joinOn) {
        query += ` ON ${joinOn}`;
      }
    }

    if (where) query += ` WHERE ${where}`;
    if (groupBy) query += ` GROUP BY ${groupBy}`;
    if (having) query += ` HAVING ${having}`;
    if (order) query += ` ORDER BY ${order}`;

    if (dialect !== 'sqlserver') {
      if (limit) query += ` LIMIT ${limit}`;
      if (offset) query += ` OFFSET ${offset}`;
    } else if (offset) {
      query += `${order ? '' : ' ORDER BY (SELECT NULL)'} OFFSET ${offset} ROWS`;
      if (limit) query += ` FETCH NEXT ${limit} ROWS ONLY`;
    }

    query += ';';

    this.sqlOutput = query;
  }

  sqlToJsonTemplate(): void {
    const columns = this.extractSqlColumns(this.sqlInput || '');
    if (!columns.length) {
      this.conversionOutput = 'No SELECT columns found to generate JSON.';
      return;
    }

    const obj: Record<string, any> = {};
    for (const col of columns) {
      obj[col.name] = this.defaultValueForSqlType(col.type);
    }
    this.conversionOutput = JSON.stringify([obj], null, 2);
  }

  base64Encode(): void {
    try {
      this.encodingOutput = btoa(unescape(encodeURIComponent(this.plainText || '')));
    } catch {
      this.encodingOutput = 'Unable to encode input.';
    }
  }

  base64Decode(): void {
    try {
      this.encodingOutput = decodeURIComponent(escape(atob(this.plainText || '')));
    } catch {
      this.encodingOutput = 'Invalid Base64 input.';
    }
  }

  urlEncode(): void {
    this.encodingOutput = encodeURIComponent(this.plainText || '');
  }

  urlDecode(): void {
    try {
      this.encodingOutput = decodeURIComponent(this.plainText || '');
    } catch {
      this.encodingOutput = 'Invalid URL encoded input.';
    }
  }

  htmlEncode(): void {
    const div = document.createElement('div');
    div.textContent = this.plainText || '';
    this.encodingOutput = div.innerHTML;
  }

  htmlDecode(): void {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = this.plainText || '';
    this.encodingOutput = textarea.value;
  }

  generateUuid(): void {
    this.devOutput = crypto.randomUUID();
  }

  generateGuid(): void {
    this.devOutput = crypto.randomUUID().toUpperCase();
  }

  async generateHash(): Promise<void> {
    try {
      const data = new TextEncoder().encode(this.plainText || '');
      const digest = await crypto.subtle.digest(this.hashAlgorithm, data);
      const bytes = Array.from(new Uint8Array(digest));
      this.devOutput = bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      this.devOutput = 'Unable to generate hash in this browser.';
    }
  }

  decodeJwt(): void {
    try {
      const token = (this.jwtInput || '').trim();
      const parts = token.split('.');
      if (parts.length < 2) {
        this.devOutput = 'Invalid JWT token.';
        return;
      }

      const header = this.base64UrlDecode(parts[0]);
      const payload = this.base64UrlDecode(parts[1]);
      this.devOutput = `Header:\n${JSON.stringify(JSON.parse(header), null, 2)}\n\nPayload:\n${JSON.stringify(JSON.parse(payload), null, 2)}`;
    } catch {
      this.devOutput = 'Invalid JWT token format.';
    }
  }

  testRegex(): void {
    try {
      const regex = new RegExp(this.regexPattern || '', this.regexFlags || 'g');
      const matches = Array.from((this.regexTestText || '').matchAll(regex));
      if (!matches.length) {
        this.devOutput = 'No matches found.';
        return;
      }

      const output = matches.map((m, i) => `Match ${i + 1}: "${m[0]}" at index ${m.index}`).join('\n');
      this.devOutput = output;
    } catch (error: any) {
      this.devOutput = `Regex error: ${error?.message || 'Invalid pattern'}`;
    }
  }

  unixToDate(): void {
    const raw = (this.unixInput || '').trim();
    const num = Number(raw);
    if (!Number.isFinite(num)) {
      this.dateOutput = 'Enter a valid Unix timestamp.';
      return;
    }

    const ms = raw.length <= 10 ? num * 1000 : num;
    const dt = new Date(ms);
    if (Number.isNaN(dt.getTime())) {
      this.dateOutput = 'Invalid timestamp.';
      return;
    }

    this.dateOutput = `Local: ${dt.toString()}\nUTC: ${dt.toISOString()}`;
  }

  dateToUnix(): void {
    const raw = (this.dateInput || '').trim();
    if (!raw) {
      this.dateOutput = 'Choose a date/time first.';
      return;
    }

    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) {
      this.dateOutput = 'Invalid date/time.';
      return;
    }

    this.dateOutput = `Seconds: ${Math.floor(dt.getTime() / 1000)}\nMilliseconds: ${dt.getTime()}`;
  }

  calculateDateDiff(): void {
    if (!this.dateDiffStart || !this.dateDiffEnd) {
      this.dateOutput = 'Select both start and end dates.';
      return;
    }

    const start = new Date(this.dateDiffStart);
    const end = new Date(this.dateDiffEnd);
    const diffMs = Math.abs(end.getTime() - start.getTime());

    const totalMinutes = Math.floor(diffMs / (1000 * 60));
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
    const minutes = totalMinutes % 60;

    this.dateOutput = `Difference: ${days} day(s), ${hours} hour(s), ${minutes} minute(s)`;
  }

  convertTimezone(): void {
    if (!this.timezoneDateTime) {
      this.dateOutput = 'Choose a date/time first.';
      return;
    }

    const source = new Date(this.timezoneDateTime);
    if (Number.isNaN(source.getTime())) {
      this.dateOutput = 'Invalid datetime input.';
      return;
    }

    const fromText = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'full',
      timeStyle: 'long',
      timeZone: this.fromTimezone
    }).format(source);

    const toText = new Intl.DateTimeFormat('en-US', {
      dateStyle: 'full',
      timeStyle: 'long',
      timeZone: this.toTimezone
    }).format(source);

    this.dateOutput = `${this.fromTimezone}: ${fromText}\n${this.toTimezone}: ${toText}`;
  }

  generateCron(): void {
    this.cronExpression = `${this.cronMinute || '*'} ${this.cronHour || '*'} ${this.cronDayMonth || '*'} ${this.cronMonth || '*'} ${this.cronDayWeek || '*'}`;
    this.dateOutput = `Generated cron: ${this.cronExpression}`;
  }

  validateCron(): void {
    const cron = (this.cronExpression || '').trim();
    const parts = cron.split(/\s+/);
    if (parts.length < 5 || parts.length > 6) {
      this.dateOutput = 'Invalid cron: must contain 5 or 6 fields.';
      return;
    }

    const tokenRegex = /^[\d\*\/,\-]+$/;
    const valid = parts.every((p) => tokenRegex.test(p));
    this.dateOutput = valid ? 'Cron expression looks valid.' : 'Cron expression has invalid characters.';
  }

  formatHtml(): void {
    this.webOutput = this.formatMarkup(this.webInput || '');
  }

  formatCss(): void {
    this.webOutput = this.basicBraceFormatter(this.webInput || '');
  }

  formatJs(): void {
    this.webOutput = this.basicBraceFormatter(this.webInput || '');
  }

  htmlToMarkdown(): void {
    let text = this.webInput || '';
    text = text.replace(/<h1[^>]*>(.*?)<\/h1>/gi, '# $1\n');
    text = text.replace(/<h2[^>]*>(.*?)<\/h2>/gi, '## $1\n');
    text = text.replace(/<h3[^>]*>(.*?)<\/h3>/gi, '### $1\n');
    text = text.replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**');
    text = text.replace(/<b[^>]*>(.*?)<\/b>/gi, '**$1**');
    text = text.replace(/<em[^>]*>(.*?)<\/em>/gi, '*$1*');
    text = text.replace(/<i[^>]*>(.*?)<\/i>/gi, '*$1*');
    text = text.replace(/<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gi, '[$2]($1)');
    text = text.replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n');
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<p[^>]*>(.*?)<\/p>/gi, '$1\n\n');
    text = text.replace(/<[^>]+>/g, '');
    this.webOutput = text.replace(/\n{3,}/g, '\n\n').trim();
  }

  convertColor(): void {
    const raw = (this.colorInput || '').trim();

    if (raw.startsWith('#')) {
      const rgb = this.hexToRgb(raw);
      if (!rgb) {
        this.webOutput = 'Invalid HEX color.';
        return;
      }
      const hsl = this.rgbToHsl(rgb.r, rgb.g, rgb.b);
      this.webOutput = `HEX: ${this.normalizeHex(raw)}\nRGB: rgb(${rgb.r}, ${rgb.g}, ${rgb.b})\nHSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
      return;
    }

    const rgbMatch = raw.match(/^rgb\s*\((\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
    if (rgbMatch) {
      const r = Number(rgbMatch[1]);
      const g = Number(rgbMatch[2]);
      const b = Number(rgbMatch[3]);
      const hex = this.rgbToHex(r, g, b);
      const hsl = this.rgbToHsl(r, g, b);
      this.webOutput = `HEX: ${hex}\nRGB: rgb(${r}, ${g}, ${b})\nHSL: hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
      return;
    }

    const hslMatch = raw.match(/^hsl\s*\((\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%\s*\)$/i);
    if (hslMatch) {
      const h = Number(hslMatch[1]);
      const s = Number(hslMatch[2]);
      const l = Number(hslMatch[3]);
      const rgb = this.hslToRgb(h, s, l);
      const hex = this.rgbToHex(rgb.r, rgb.g, rgb.b);
      this.webOutput = `HEX: ${hex}\nRGB: rgb(${rgb.r}, ${rgb.g}, ${rgb.b})\nHSL: hsl(${h}, ${s}%, ${l}%)`;
      return;
    }

    this.webOutput = 'Unsupported color format. Use HEX, rgb(...), or hsl(...).';
  }

  applySampleColor(value: string): void {
    this.colorInput = String(value || '').trim();
  }

  isValidColorInput(): boolean {
    const raw = String(this.colorInput || '').trim();
    if (!raw) return false;
    try {
      return typeof CSS !== 'undefined' && !!CSS.supports && CSS.supports('color', raw);
    } catch {
      return false;
    }
  }

  getColorPreviewValue(): string {
    return this.isValidColorInput() ? String(this.colorInput || '').trim() : 'repeating-linear-gradient(45deg, #f1f5f9, #f1f5f9 6px, #e2e8f0 6px, #e2e8f0 12px)';
  }

  private toPascalCase(value: string): string {
    return String(value || '')
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .split(' ')
      .filter(Boolean)
      .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
      .join('') || 'GeneratedType';
  }

  private buildCSharpClass(name: string, sample: any, output: string[], generated: Set<string>): void {
    if (generated.has(name)) return;
    generated.add(name);

    const props: string[] = [];
    if (sample && typeof sample === 'object' && !Array.isArray(sample)) {
      for (const [key, value] of Object.entries(sample)) {
        const propName = this.toPascalCase(key);
        const type = this.inferCSharpType(propName, value, output, generated);
        props.push(`    public ${type} ${propName} { get; set; }`);
      }
    }

    output.push(`public class ${name}\n{\n${props.join('\n')}\n}`);
  }

  private inferCSharpType(propName: string, value: any, output: string[], generated: Set<string>): string {
    if (value === null || value === undefined) return 'string?';
    if (Array.isArray(value)) {
      if (!value.length) return 'List<string>';
      const first = value[0];
      if (typeof first === 'object' && first !== null) {
        const nestedName = `${propName}Item`;
        this.buildCSharpClass(nestedName, first, output, generated);
        return `List<${nestedName}>`;
      }
      return `List<${this.mapPrimitiveToCSharp(first)}>`;
    }
    if (typeof value === 'object') {
      const nestedName = propName;
      this.buildCSharpClass(nestedName, value, output, generated);
      return nestedName;
    }
    return this.mapPrimitiveToCSharp(value);
  }

  private mapPrimitiveToCSharp(value: any): string {
    if (typeof value === 'number') return Number.isInteger(value) ? 'int' : 'decimal';
    if (typeof value === 'boolean') return 'bool';
    if (typeof value === 'string') {
      if (/^\d{4}-\d{2}-\d{2}/.test(value)) return 'DateTime';
      return 'string';
    }
    return 'string';
  }

  private buildTsInterface(name: string, sample: any, output: string[], generated: Set<string>): void {
    if (generated.has(name)) return;
    generated.add(name);

    const props: string[] = [];
    if (sample && typeof sample === 'object' && !Array.isArray(sample)) {
      for (const [key, value] of Object.entries(sample)) {
        const tsType = this.inferTsType(this.toPascalCase(key), value, output, generated);
        props.push(`  ${key}: ${tsType};`);
      }
    }

    output.push(`export interface ${name} {\n${props.join('\n')}\n}`);
  }

  private inferTsType(propName: string, value: any, output: string[], generated: Set<string>): string {
    if (value === null || value === undefined) return 'any';
    if (Array.isArray(value)) {
      if (!value.length) return 'any[]';
      const first = value[0];
      if (typeof first === 'object' && first !== null) {
        const nested = `${propName}Item`;
        this.buildTsInterface(nested, first, output, generated);
        return `${nested}[]`;
      }
      return `${this.mapPrimitiveToTs(first)}[]`;
    }
    if (typeof value === 'object') {
      const nested = propName;
      this.buildTsInterface(nested, value, output, generated);
      return nested;
    }
    return this.mapPrimitiveToTs(value);
  }

  private mapPrimitiveToTs(value: any): string {
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (typeof value === 'string') return 'string';
    return 'any';
  }

  private extractSqlColumns(sql: string): Array<{ name: string; type: string }> {
    const text = sql || '';
    const createMatch = text.match(/create\s+table[\s\S]*?\(([^;]+)\)/i);
    if (createMatch) {
      const lines = createMatch[1].split(',');
      return lines
        .map((line) => line.trim())
        .filter((line) => !!line && !/^constraint\b/i.test(line) && !/^primary\s+key\b/i.test(line))
        .map((line) => {
          const parts = line.split(/\s+/);
          return { name: parts[0]?.replace(/[\[\]`\"]/g, '') || 'Column', type: parts[1] || 'varchar' };
        });
    }

    const selectMatch = text.match(/select\s+([\s\S]*?)\s+from\s+/i);
    if (selectMatch) {
      return selectMatch[1]
        .split(',')
        .map((col) => col.trim())
        .filter(Boolean)
        .map((col) => {
          const aliasMatch = col.match(/\bas\s+([a-zA-Z0-9_]+)/i);
          const name = aliasMatch?.[1] || col.split('.').pop() || col;
          return { name: name.replace(/[\[\]`\"]/g, ''), type: 'varchar' };
        });
    }

    return [];
  }

  private mapSqlTypeToCSharp(sqlTypeRaw: string): string {
    const sqlType = String(sqlTypeRaw || '').toLowerCase();
    if (/bigint/.test(sqlType)) return 'long';
    if (/int/.test(sqlType)) return 'int';
    if (/decimal|numeric|money|float|real|double/.test(sqlType)) return 'decimal';
    if (/bit|bool/.test(sqlType)) return 'bool';
    if (/date|time/.test(sqlType)) return 'DateTime';
    if (/uniqueidentifier|uuid/.test(sqlType)) return 'Guid';
    return 'string';
  }

  private defaultValueForSqlType(sqlTypeRaw: string): any {
    const t = String(sqlTypeRaw || '').toLowerCase();
    if (/int|decimal|float|double|numeric|money|real/.test(t)) return 0;
    if (/bit|bool/.test(t)) return false;
    if (/date|time/.test(t)) return '2026-01-01T00:00:00Z';
    return '';
  }

  private base64UrlDecode(input: string): string {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = normalized + (pad ? '='.repeat(4 - pad) : '');
    return decodeURIComponent(escape(atob(padded)));
  }

  private getTimezones(): string[] {
    try {
      const dynamicList = (Intl as any).supportedValuesOf ? (Intl as any).supportedValuesOf('timeZone') : [];
      if (Array.isArray(dynamicList) && dynamicList.length) {
        return ['UTC', 'Asia/Kolkata', 'America/New_York', ...dynamicList.filter((x: string) => x !== 'UTC' && x !== 'Asia/Kolkata' && x !== 'America/New_York')];
      }
    } catch {
      // Ignore fallback path.
    }

    return ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London', 'Asia/Dubai', 'Asia/Singapore'];
  }

  private formatMarkup(html: string): string {
    const tokens = html.replace(/>\s+</g, '><').split(/(?=<)|(?<=>)/g).filter(Boolean);
    let indent = 0;
    const out: string[] = [];

    for (const token of tokens) {
      const t = token.trim();
      if (!t) continue;

      if (/^<\//.test(t)) indent = Math.max(0, indent - 1);
      out.push(`${'  '.repeat(indent)}${t}`);
      if (/^<[^!/][^>]*[^/]>$/.test(t) && !/^<\//.test(t)) indent++;
    }

    return out.join('\n');
  }

  private basicBraceFormatter(text: string): string {
    const normalized = text
      .replace(/\{/g, '{\n')
      .replace(/\}/g, '\n}\n')
      .replace(/;/g, ';\n')
      .replace(/\n{2,}/g, '\n');

    const lines = normalized.split('\n').map((x) => x.trim()).filter(Boolean);
    let indent = 0;
    const out: string[] = [];

    for (const line of lines) {
      if (line.startsWith('}')) indent = Math.max(0, indent - 1);
      out.push(`${'  '.repeat(indent)}${line}`);
      if (line.endsWith('{')) indent++;
    }

    return out.join('\n');
  }

  private normalizeHex(hex: string): string {
    let value = hex.trim().replace('#', '');
    if (value.length === 3) {
      value = value.split('').map((c) => c + c).join('');
    }
    return `#${value.toUpperCase()}`;
  }

  private hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const n = this.normalizeHex(hex).replace('#', '');
    if (!/^[0-9A-Fa-f]{6}$/.test(n)) return null;
    return {
      r: parseInt(n.slice(0, 2), 16),
      g: parseInt(n.slice(2, 4), 16),
      b: parseInt(n.slice(4, 6), 16)
    };
  }

  private rgbToHex(r: number, g: number, b: number): string {
    const toHex = (n: number) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0').toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  private rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;

    let h = 0;
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }

    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

    return { h, s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  private hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
    const hn = ((h % 360) + 360) % 360;
    const sn = Math.max(0, Math.min(100, s)) / 100;
    const ln = Math.max(0, Math.min(100, l)) / 100;

    const c = (1 - Math.abs(2 * ln - 1)) * sn;
    const x = c * (1 - Math.abs((hn / 60) % 2 - 1));
    const m = ln - c / 2;

    let r = 0;
    let g = 0;
    let b = 0;

    if (hn < 60) {
      r = c; g = x; b = 0;
    } else if (hn < 120) {
      r = x; g = c; b = 0;
    } else if (hn < 180) {
      r = 0; g = c; b = x;
    } else if (hn < 240) {
      r = 0; g = x; b = c;
    } else if (hn < 300) {
      r = x; g = 0; b = c;
    } else {
      r = c; g = 0; b = x;
    }

    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    };
  }
}
