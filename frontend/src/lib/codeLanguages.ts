/**
 * The programming languages of the practice tasks. Python and JavaScript run in the browser; the others are run by the
 * server with the compilers installed on this computer (localhost only).
 */
type CommentStyle = 'slash' | 'hash' | 'slashHash' | 'dash' | 'quote';

export interface CodeLanguage {
  id: string;
  name: string;
  file: string;
  /** The command that runs the file in a terminal. */
  run: string;
  /** How a line is printed, for the empty editor. */
  print: string;
  comment: CommentStyle;
  /** Where to get the compiler, for a language that is not installed. */
  site?: string;
}

export const CODE_LANGUAGES: CodeLanguage[] = [
  { id: 'python', name: 'Python', file: 'practice.py', run: 'python practice.py', print: 'print("Hello!")', comment: 'hash' },
  { id: 'javascript', name: 'JavaScript', file: 'practice.js', run: 'node practice.js', print: 'console.log("Hello!")', comment: 'slash' },
  { id: 'typescript', name: 'TypeScript', file: 'practice.ts', run: 'node practice.ts', print: 'console.log("Hello!")', comment: 'slash', site: 'nodejs.org' },
  { id: 'csharp', name: 'C#', file: 'Program.cs', run: 'dotnet run', print: 'Console.WriteLine("Hello!");', comment: 'slash', site: 'dotnet.microsoft.com' },
  { id: 'java', name: 'Java', file: 'Main.java', run: 'java Main.java', print: 'System.out.println("Hello!");', comment: 'slash', site: 'adoptium.net' },
  { id: 'cpp', name: 'C++', file: 'practice.cpp', run: 'g++ practice.cpp -o practice && ./practice', print: 'std::cout << "Hello!";', comment: 'slash', site: 'msys2.org' },
  { id: 'c', name: 'C', file: 'practice.c', run: 'gcc practice.c -o practice && ./practice', print: 'printf("Hello!");', comment: 'slash', site: 'msys2.org' },
  { id: 'go', name: 'Go', file: 'practice.go', run: 'go run practice.go', print: 'fmt.Println("Hello!")', comment: 'slash', site: 'go.dev' },
  { id: 'rust', name: 'Rust', file: 'practice.rs', run: 'rustc practice.rs && ./practice', print: 'println!("Hello!");', comment: 'slash', site: 'rust-lang.org' },
  { id: 'php', name: 'PHP', file: 'practice.php', run: 'php practice.php', print: '<?php echo "Hello!";', comment: 'slashHash', site: 'php.net' },
  { id: 'ruby', name: 'Ruby', file: 'practice.rb', run: 'ruby practice.rb', print: 'puts "Hello!"', comment: 'hash', site: 'ruby-lang.org' },
  { id: 'kotlin', name: 'Kotlin', file: 'practice.kt', run: 'kotlinc practice.kt -include-runtime -d practice.jar && java -jar practice.jar', print: 'println("Hello!")', comment: 'slash', site: 'kotlinlang.org' },
  { id: 'swift', name: 'Swift', file: 'practice.swift', run: 'swift practice.swift', print: 'print("Hello!")', comment: 'slash', site: 'swift.org' },
  { id: 'dart', name: 'Dart', file: 'practice.dart', run: 'dart run practice.dart', print: "print('Hello!');", comment: 'slash', site: 'dart.dev' },
  { id: 'scala', name: 'Scala', file: 'practice.scala', run: 'scala run practice.scala', print: 'println("Hello!")', comment: 'slash', site: 'scala-lang.org' },
  { id: 'fsharp', name: 'F#', file: 'practice.fsx', run: 'dotnet fsi practice.fsx', print: 'printfn "Hello!"', comment: 'slash', site: 'dotnet.microsoft.com' },
  { id: 'vb', name: 'Visual Basic', file: 'practice.vb', run: 'dotnet run', print: 'Console.WriteLine("Hello!")', comment: 'quote', site: 'dotnet.microsoft.com' },
  { id: 'lua', name: 'Lua', file: 'practice.lua', run: 'lua practice.lua', print: 'print("Hello!")', comment: 'dash', site: 'lua.org' },
  { id: 'perl', name: 'Perl', file: 'practice.pl', run: 'perl practice.pl', print: 'print "Hello!\\n";', comment: 'hash', site: 'perl.org' },
  { id: 'r', name: 'R', file: 'practice.R', run: 'Rscript practice.R', print: 'cat("Hello!\\n")', comment: 'hash', site: 'r-project.org' },
  { id: 'julia', name: 'Julia', file: 'practice.jl', run: 'julia practice.jl', print: 'println("Hello!")', comment: 'hash', site: 'julialang.org' },
  { id: 'haskell', name: 'Haskell', file: 'practice.hs', run: 'runghc practice.hs', print: 'main = putStrLn "Hello!"', comment: 'dash', site: 'haskell.org' },
  { id: 'elixir', name: 'Elixir', file: 'practice.exs', run: 'elixir practice.exs', print: 'IO.puts("Hello!")', comment: 'hash', site: 'elixir-lang.org' },
  { id: 'pascal', name: 'Pascal', file: 'practice.pas', run: 'fpc practice.pas && ./practice', print: "writeln('Hello!');", comment: 'slash', site: 'freepascal.org' },
  { id: 'groovy', name: 'Groovy', file: 'practice.groovy', run: 'groovy practice.groovy', print: 'println "Hello!"', comment: 'slash', site: 'groovy-lang.org' },
  { id: 'bash', name: 'Bash', file: 'practice.sh', run: 'bash practice.sh', print: 'echo "Hello!"', comment: 'hash', site: 'git-scm.com' },
  { id: 'powershell', name: 'PowerShell', file: 'practice.ps1', run: 'powershell -File practice.ps1', print: 'Write-Output "Hello!"', comment: 'hash' },
];

const BROWSER_LANGUAGES = ['python', 'javascript'];

export const runsInBrowser = (id: string) => BROWSER_LANGUAGES.includes(id);
export const codeLanguage = (id: string) => CODE_LANGUAGES.find((l) => l.id === id);

/** "Python3  ./practice.py" is the same command as "python practice.py". */
const plainCommand = (text: string) => text.trim().toLowerCase().replace(/^(python3|py)(?= )/, 'python').replace(/\.[\\/]/g, '').replace(/\s+/g, ' ');

/** Does this line of a terminal run the student's file? The short "run" works for every language. */
export const isRunCommand = (id: string, text: string) => [plainCommand(codeLanguage(id)?.run ?? 'run'), 'run'].includes(plainCommand(text));

/** The language a question is about: "Напишите команду C#…" → C#. One-letter names (C, R) are too easy to meet by chance. */
export const languageInText = (text: string): CodeLanguage | undefined =>
  CODE_LANGUAGES.filter((l) => l.name.length > 1)
    .sort((a, b) => b.name.length - a.name.length)
    .find((l) => new RegExp(`(?<![\\p{L}\\d])${l.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d+#])`, 'u').test(text));
