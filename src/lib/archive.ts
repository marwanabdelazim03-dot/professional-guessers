export type Category =
  | "WEB"
  | "PWN"
  | "REV"
  | "CRYPTO"
  | "FORENSICS"
  | "RECON";

export type Writeup = {
  id: string;
  title: string;
  category: Category;
  difficulty: "EASY" | "MEDIUM" | "HARD" | "INSANE";
  platform: string;
  event: string;
  points: number;
  author: string;
  date: string;
  summary: string;
  snippet: string;
  tags: string[];
};

export const CATEGORIES: Category[] = [
  "WEB",
  "PWN",
  "REV",
  "CRYPTO",
  "FORENSICS",
  "RECON",
];

export const WRITEUPS: Writeup[] = [
  {
    id: "PG-041",
    title: "Vault of Almost-Secure Tokens",
    category: "WEB",
    difficulty: "MEDIUM",
    platform: "CTFtime",
    event: "Cairo Shield 2026",
    points: 350,
    author: "0xOracle",
    date: "2026-09-04",
    summary:
      "The signing key rotated every 90 seconds — but the verification endpoint never checked which generation it was accepting. A precise race condition turned a valid token from the past into a present-day session.",
    snippet: "jwt.decode(token, key=rotate(now - 90), verify=True)",
    tags: ["JWT", "race condition", "auth"],
  },
  {
    id: "PG-040",
    title: "Heap Notes, Stack Rules",
    category: "PWN",
    difficulty: "HARD",
    platform: "pwn.college",
    event: "Nile Qualifier",
    points: 500,
    author: "nullbyte_ghost",
    date: "2026-08-28",
    summary:
      "A custom allocator reused freed chunks without clearing the size field. We groomed the tcache, forged a chunk boundary, and turned a double free into a controlled arbitrary write.",
    snippet: "alloc(0x88, b'A'*0x80 + p64(0x91)); free(0); free(1)",
    tags: ["glibc", "tcache poisoning", "heap"],
  },
  {
    id: "PG-038",
    title: "The Algorithm That Forgot Itself",
    category: "CRYPTO",
    difficulty: "INSANE",
    platform: "CryptoHack",
    event: "PG Invitational",
    points: 600,
    author: "cipher_sphinx",
    date: "2026-08-11",
    summary:
      "A homomorphic scheme leaked just enough structure in its ciphertext padding to recover the private exponent. Two hundred lines of lattice reduction later, the plaintext was ours.",
    snippet: "BKZ.block_size = 24; M = matrix(ZZ, rows).LLL()",
    tags: ["lattice", "LLL", "RSA"],
  },
  {
    id: "PG-036",
    title: "Artifact 0x1F: The Vanishing Process",
    category: "FORENSICS",
    difficulty: "MEDIUM",
    platform: "Hack The Box",
    event: "Digital Nile CTF",
    points: 300,
    author: "Sherlock_404",
    date: "2026-07-30",
    summary:
      "A memory image with an unlinked process hiding in plain sight. Reconstructing the virtual memory descriptor gave us the command line the attacker hoped we would never see.",
    snippet: "volatility3 -f mem.raw windows.pslist --pid 2841",
    tags: ["volatility", "memory", "rootkit"],
  },
  {
    id: "PG-034",
    title: "Unpacking the Red Lady",
    category: "REV",
    difficulty: "HARD",
    platform: "root-me",
    event: "Cairo Shield 2026",
    points: 450,
    author: "MapX",
    date: "2026-07-14",
    summary:
      "A three-stage packer with a decryption routine hidden in exception handlers. We traced the SEH chain, dumped the unpacked image at the right moment, and recovered the check function.",
    snippet: "bp 0x401A32; dump mem 0x400000 0x2000",
    tags: ["unpacking", "x86", "SEH"],
  },
  {
    id: "PG-031",
    title: "The Subdomain That Wasn't There",
    category: "RECON",
    difficulty: "EASY",
    platform: "Bugcrowd",
    event: "PG Weekly",
    points: 150,
    author: "anchor_amr",
    date: "2026-06-22",
    summary:
      "A stale DNS record still pointed at a retired staging host. The host was gone, but the certificate transparency log remembered its name — and the flag was on the new owner's index page.",
    snippet: "certspotter -d target.eg | jq '.[].dns_names[]'",
    tags: ["CT logs", "DNS", "passive"],
  },
  {
    id: "PG-029",
    title: "Printable Characters Only",
    category: "CRYPTO",
    difficulty: "EASY",
    platform: "CTFtime",
    event: "Nile Qualifier",
    points: 200,
    author: "lambda_lotus",
    date: "2026-06-03",
    summary:
      "A substitution cipher that looked like noise until we noticed the word lengths matched a known quote. Frequency analysis did the rest in nine seconds.",
    snippet: "solve('qwerty…', lang='en', ngram=4)",
    tags: ["classical", "frequency", "automation"],
  },
  {
    id: "PG-027",
    title: "Tamagotchi of Doom",
    category: "PWN",
    difficulty: "MEDIUM",
    platform: "pwn.college",
    event: "PG Weekly",
    points: 325,
    author: "segfault_sam",
    date: "2026-05-18",
    summary:
      "A cute pet simulator with an integer underflow in the feeding counter. Negative hunger meant unlimited moves, and an unchecked index gave us a shell.",
    snippet: "sendlineafter(b'>', b'-' + b'9'*3)",
    tags: ["integer bug", "stack", "shellcode"],
  },
  {
    id: "PG-024",
    title: "The Packet That Came Back",
    category: "FORENSICS",
    difficulty: "HARD",
    platform: "Hack The Box",
    event: "Digital Nile CTF",
    points: 475,
    author: "packet_falcon",
    date: "2026-04-27",
    summary:
      "A pcap with a single retransmitted TCP segment carrying different payload bytes. Reassembling both versions revealed the exfiltrated data hidden in the discrepancy.",
    snippet: "tshark -r cap.pcap -Y 'tcp.analysis.retransmission' -T fields",
    tags: ["pcap", "TCP", "exfil"],
  },
  {
    id: "PG-021",
    title: "Glitch in the Firmware",
    category: "REV",
    difficulty: "MEDIUM",
    platform: "root-me",
    event: "PG Invitational",
    points: 375,
    author: "byte_pharaoh",
    date: "2026-04-02",
    summary:
      "A firmware blob for a device that does not exist. Entropy analysis found a compressed region; a single voltage-glitch-inspired patch bypassed the signature check in emulation.",
    snippet: "binwalk -e firmware.bin --run-as=root",
    tags: ["firmware", "emulation", "patching"],
  },
  {
    id: "PG-018",
    title: "Bucket List",
    category: "WEB",
    difficulty: "EASY",
    platform: "CTFtime",
    event: "Cairo Shield 2026",
    points: 180,
    author: "grep_aladdin",
    date: "2026-03-15",
    summary:
      "A public S3 bucket whose object names were the challenge hints. The flag was in a file named after the one thing nobody thought to list: the bucket policy itself.",
    snippet: "aws s3api get-bucket-policy --bucket pg-challenge-eg",
    tags: ["cloud", "S3", "misconfig"],
  },
  {
    id: "PG-015",
    title: "The Last Compiler",
    category: "REV",
    difficulty: "INSANE",
    platform: "pwn.college",
    event: "Nile Qualifier",
    points: 650,
    author: "MapX",
    date: "2026-02-08",
    summary:
      "A challenge written in an esoteric language that compiles to itself. We reconstructed the semantics by treating each instruction as a constraint and letting Z3 do the guessing.",
    snippet: "s.add(And([reg[i] == 0 for i in halted]))",
    tags: ["esolang", "z3", "semantics"],
  },
];
