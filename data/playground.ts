// Python and JavaScript run in the browser; Go and Rust run on their official playgrounds (see lib/run-code.ts).
export type PlaygroundLanguage = "python" | "javascript" | "go" | "rust";
export interface PlaygroundLanguageInfo {
  label: string;
  filename: string;
  monaco: string;
  /** How a program reads the Input panel, or null when the language's runtime has no standard input. */
  inputHelp: string | null;
  /** The first example is the starting code. */
  examples: { name: string; code: string }[];
}

const src = (strings: TemplateStringsArray, ...values: unknown[]) => String.raw(strings, ...values).replace(/^\n/, "");

export const PLAYGROUND_LANGUAGES: Record<PlaygroundLanguage, PlaygroundLanguageInfo> = {
  python: { label: "Python", filename: "main.py", monaco: "python", inputHelp: "For input(), add one line per call before you run.", examples: [
    { name: "Hello, Python", code: `# A little space to experiment\nname = "Ada"\nprint(f"Hello, {name}!")\n\nnumbers = [1, 2, 3, 4, 5]\nprint("Squares:", [number ** 2 for number in numbers])\n` },
    { name: "Two sum", code: `def two_sum(nums, target):\n    seen = {}\n    for index, number in enumerate(nums):\n        complement = target - number\n        if complement in seen:\n            return [seen[complement], index]\n        seen[number] = index\n    return []\n\nprint(two_sum([2, 7, 11, 15], 9))\n` },
    { name: "Read input", code: `# Add a name in the Input panel before running.\nname = input("What is your name? ")\nprint(f"Nice to meet you, {name}!")\n` },
    { name: "Frequency map", code: `from collections import Counter\n\nwords = ["tree", "graph", "tree", "heap", "graph", "tree"]\ncounts = Counter(words)\nfor word, count in counts.most_common():\n    print(f"{word}: {count}")\n` },
  ] },
  javascript: { label: "JavaScript", filename: "main.js", monaco: "javascript", inputHelp: "For prompt(), add one line per call before you run.", examples: [
    { name: "Hello, JavaScript", code: `const name = "Ada";\nconsole.log(\`Hello, ${"${name}"}!\`);\n\nconst numbers = [1, 2, 3, 4, 5];\nconsole.log("Squares:", numbers.map(number => number ** 2));\n` },
    { name: "Two sum", code: `function twoSum(nums, target) {\n  const seen = new Map();\n  for (let i = 0; i < nums.length; i++) {\n    const complement = target - nums[i];\n    if (seen.has(complement)) return [seen.get(complement), i];\n    seen.set(nums[i], i);\n  }\n  return [];\n}\n\nconsole.log(twoSum([2, 7, 11, 15], 9));\n` },
    { name: "Read input", code: `// Add a name in the Input panel before running.\nconst name = prompt("What is your name? ");\nconsole.log(\`Nice to meet you, ${"${name}"}!\`);\n` },
  ] },
  go: { label: "Go", filename: "main.go", monaco: "go", inputHelp: null, examples: [
    { name: "Hello, Go", code: src`
package main

import "fmt"

func main() {
	name := "Ada"
	fmt.Printf("Hello, %s!\n", name)

	numbers := []int{1, 2, 3, 4, 5}
	squares := make([]int, 0, len(numbers))
	for _, n := range numbers {
		squares = append(squares, n*n)
	}
	fmt.Println("Squares:", squares)
}
` },
    { name: "Two sum", code: src`
package main

import "fmt"

func twoSum(nums []int, target int) []int {
	seen := make(map[int]int) // value -> index
	for i, n := range nums {
		if j, ok := seen[target-n]; ok {
			return []int{j, i}
		}
		seen[n] = i
	}
	return nil
}

func main() {
	fmt.Println(twoSum([]int{2, 7, 11, 15}, 9))
}
` },
    { name: "Worker pool", code: src`
package main

import (
	"fmt"
	"sync"
)

func main() {
	jobs := make(chan int)
	results := make(chan int)

	var wg sync.WaitGroup
	for range 3 { // three workers share one queue
		wg.Add(1)
		go func() {
			defer wg.Done()
			for n := range jobs {
				results <- n * n
			}
		}()
	}

	go func() {
		for n := 1; n <= 10; n++ {
			jobs <- n
		}
		close(jobs) // no more work: the workers' range loops end
		wg.Wait()
		close(results) // no more results: the loop below ends
	}()

	sum := 0
	for r := range results {
		sum += r
	}
	fmt.Println("Sum of squares:", sum)
}
` },
    { name: "Generic stack", code: src`
package main

import "fmt"

type Stack[T any] struct{ items []T }

func (s *Stack[T]) Push(item T) { s.items = append(s.items, item) }

func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		return zero, false
	}
	last := s.items[len(s.items)-1]
	s.items = s.items[:len(s.items)-1]
	return last, true
}

func main() {
	var s Stack[string]
	s.Push("a")
	s.Push("b")
	fmt.Println(s.Pop())
	fmt.Println(s.Pop())
	_, ok := s.Pop()
	fmt.Println("anything left?", ok)
}
` },
  ] },
  rust: { label: "Rust", filename: "main.rs", monaco: "rust", inputHelp: null, examples: [
    { name: "Hello, Rust", code: src`
fn main() {
    let name = "Ada";
    println!("Hello, {name}!");

    let numbers = [1, 2, 3, 4, 5];
    let squares: Vec<i32> = numbers.iter().map(|n| n * n).collect();
    println!("Squares: {squares:?}");
}
` },
    { name: "Two sum", code: src`
use std::collections::HashMap;

fn two_sum(nums: &[i32], target: i32) -> Option<(usize, usize)> {
    let mut seen = HashMap::new(); // value -> index
    for (i, &n) in nums.iter().enumerate() {
        if let Some(&j) = seen.get(&(target - n)) {
            return Some((j, i));
        }
        seen.insert(n, i);
    }
    None
}

fn main() {
    println!("{:?}", two_sum(&[2, 7, 11, 15], 9));
}
` },
    { name: "Ownership", code: src`
// Borrowing lets a function read a value without taking it.
fn length(text: &str) -> usize {
    text.len()
}

// Taking a String by value moves it into the function.
fn shout(text: String) -> String {
    text.to_uppercase()
}

fn main() {
    let greeting = String::from("hello");
    println!("{} has {} letters", greeting, length(&greeting));

    let loud = shout(greeting);
    println!("{loud}");

    // Uncomment to see the borrow checker at work: greeting was moved into shout.
    // println!("{greeting}");
}
` },
    { name: "Shared counter", code: src`
use std::sync::{Arc, Mutex};
use std::thread;

fn main() {
    // Arc shares ownership between threads; Mutex lets one thread in at a time.
    let counter = Arc::new(Mutex::new(0));

    let handles: Vec<_> = (0..4)
        .map(|_| {
            let counter = Arc::clone(&counter);
            thread::spawn(move || {
                for _ in 0..1000 {
                    *counter.lock().unwrap() += 1;
                }
            })
        })
        .collect();

    for handle in handles {
        handle.join().unwrap();
    }
    println!("Total: {}", *counter.lock().unwrap());
}
` },
  ] },
};

export const isPlaygroundLanguage = (value: string | null): value is PlaygroundLanguage => value !== null && Object.hasOwn(PLAYGROUND_LANGUAGES, value);
export const languageDraftKey = (language: PlaygroundLanguage) => language === "python" ? "interviewos:python-playground:code" : `interviewos:playground:${language}:code`;
export const languageInputKey = (language: PlaygroundLanguage) => language === "python" ? "interviewos:python-playground:input" : `interviewos:playground:${language}:input`;
