# Background and related work (draft, ~0.5 page + table)

Verification (Nov 29, 2026): each paper's own arXiv HTML page was read (via a fetch agent), except where noted. Labels:
- **verified**: the page itself states it.
- **unverified**: we believe it but the page we read did not state it. Check DBLP or the publisher page before submission.
- **not read**: the page could not be fetched.

Nothing here claims we ran or reproduced any of these systems, except vLLM and LMCache, which we use as components.

---

## Draft text for the report (Section 2)

**Prefix reuse.** vLLM stores the KV cache in fixed-size blocks (PagedAttention) and can share blocks across requests [vLLM]. SGLang keeps the KV of many prompts in a radix tree (RadixAttention). It evicts the least recently used leaf first and runs requests with longer matched prefixes first [SGLang]. Both keep the cache in GPU memory.

**Bigger KV tiers.** GPU memory is small, so newer systems keep KV in slower, larger memory. CachedAttention (AttentionStore) saves the KV of multi-turn conversations in host memory and disk, and uses scheduler hints to prefetch and evict [CachedAttention]. Mooncake pools the CPU, DRAM and SSD of a GPU cluster into one KV cache, and rejects requests early under overload [Mooncake]. LMCache is a KV cache layer that stores KV in CPU DRAM, local disk and remote stores, and plugs into vLLM through a connector [LMCache]. We use LMCache as our CPU tier. CacheBlend reuses KV for text chunks that are not a prefix (as in RAG) by recomputing a small set of tokens [CacheBlend]. These systems make reuse faster. They do not split a shared tier between tenants.

**Fairness.** VTC measures each client's service as weighted input and output tokens and serves the least-served client first; the KV cache appears only as a memory limit [VTC]. DLPM shows that fairness and prefix locality conflict. It adds a deficit counter to longest-prefix-match scheduling so less-served clients still get turns [DLPM]. Preble spreads prompts across GPUs to reuse shared prefixes while balancing load [Preble]. DLPM and Preble both evaluate on LooGLE [LooGLE], the long-document QA dataset we use for our replication. All three decide *which request runs next*. We study *how cache space is split*. The closest work is FairCache [FairCache]. It folds compute, memory and I/O cost into one scheduling metric, spreads the prefill cost of shared prefixes over all tenants who reuse them, and manages the cache with max-min fair allocation plus a reuse-value model. It is evaluated mainly on LEval with Mistral-7B, against LRU-based LMCache caching and a VTC variant. FairCache argues that static partitioning wastes memory when tenants differ in reuse. In our workloads every tenant reuses its prefixes equally, which is the case where static equal quotas lose least; this is a limit of our study, not a contradiction. We did not install or run FairCache.

*(Add one sentence if E3-C passes its gates:)* Mooncake also released anonymized request traces (arrival times, input/output lengths and hashes of 512-token prefix blocks, but no prompt text and no tenant IDs); we replay two of them in a cache simulator [Mooncake; trace repo + commit TODO]. (Field description taken from the team's overnight plan; not yet checked against the trace README.)

**Cache admission.** Classic caches defend against one-time items. S3-FIFO puts new objects in a small FIFO queue and moves only those hit again to the main queue [S3-FIFO]. TinyLFU admits a new item only if its recent frequency beats the item it would evict [TinyLFU]. These ideas target the scan pollution we measure in the shared pool. We did not add them to the live system; we test a bounded second-sighting filter only in trace simulation [PENDING-E3C], and a live version is future work.

**Our position.** We do not build a system that beats these. We contribute a controlled measurement study of quota policies for a CPU KV tier when several tenants share it under demand shifts, scans and bursts, with held-out seeds and per-tenant harm. Our scan result supports, on a different stack, the premise behind FairCache and DLPM: unmanaged sharing of a cache harms some tenants.

(~430 words. Cut the Bigger-tiers paragraph to 3 sentences if space is short.)

---

## Compact table for the report (pick 5–6 rows)

| Work | Decides | Where KV lives | Multi-tenant fairness? | Relation to us |
|---|---|---|---|---|
| vLLM / PagedAttention | Memory layout | GPU | No | Our engine |
| SGLang / RadixAttention | Reuse + LRU + order | GPU | No | Same LRU idea as our shared pool |
| LMCache | KV storage layer | CPU, disk, remote | No | Our CPU tier; we add tenant quotas |
| Mooncake / CachedAttention | Tiered KV, scheduling | CPU/DRAM/SSD | No | Motivates CPU tier |
| VTC / DLPM / Preble | Request order | GPU | Yes (VTC, DLPM: scheduling) | They schedule; we split space |
| FairCache | Cost + cache management | CPU (LMCache) | Yes | Closest; not reproduced |
| S3-FIFO / TinyLFU | Admission | Generic cache | No | Future fix for scan |

---

## Full comparison table (for the team; facts with verification status)

| Work | Venue / year | Problem | Key technique | Datasets / workloads | Baselines | Models / hardware |
|---|---|---|---|---|---|---|
| **FairCache**, Bai, Gao, Xu, Zhao, Zhou, Wong | **IEEE TPDS 37(11), Nov 2026, starting p. 2390** — verified from the paper PDF at `~/Documents/Courses/DIS for ML/Project/FairCache_Demystifying_Cache-Induced_Unfairness_in_Multi-Tenant_Large_Language_Model_Serving.pdf` (Nov 29). DOI 10.1109/TPDS.2026.3729988 from team notes (IEEE page refused the automated fetch). | Abstract: fair schedulers count only compute, so high-hit tenants look cheap and get priority; the first tenant to compute a shared prefix pays its prefill while others free-ride; static partitioning "overlooks workload heterogeneity, inevitably wasting host memory on low-reuse workloads". | One scheduling metric unifying compute, memory and I/O cost (CPI); shared-prefix prefill cost redistributed to all beneficiaries; cache management = max-min fair allocation + lightweight reuse-value model; two-level heap eviction in an LMCache backend. Built on vLLM + LMCache. | Main end-to-end workload **LEval** (5 tenants, 120 GB cache); Fig. 4 reuse analysis across ShareGPT, LEval, LooGLE, MagicCoder and others; a production trace from Alibaba Cloud (QwenBailian, >34M KV-cache access records) — from the PDF text | **dynaCC** (LMCache context caching + LRU eviction + FCFS) and **VTC-CC** (VTC scheduler + dynaCC cache) on the same vLLM/LMCache stack | Mistral-7B-instruct-v0.2 on 4x A10 24 GB (default); Qwen2.5-13B on H20 for an ablation |
| **DLPM / D²LPM** "Locality-aware Fair Scheduling in LLM Serving", Cao et al. | arXiv 2501.14312 (v1, Jan 2025). Venue **not stated**. | Fair schedulers ignore locality; locality-aware ones ignore fairness. | Longest-prefix-match order + deficit round-robin quantum; D²LPM adds per-worker deficits across workers. Built on SGLang. | LooGLE (long-context QA), GSM8K (tree-of-thoughts), synthetic articles (LLM-as-judge), Chatbot Arena (multi-turn) — verified | RR + LPM, Preble, VTC — verified | Llama-3.1-8B (A100 80 GB), Llama-3.2-3B (A10G) |
| **VTC** "Fairness in Serving Large Language Models", Sheng et al. | arXiv 2401.00588 (v2, Jun 2024). Venue **unverified** (believed OSDI 2024). | Request-per-minute limits waste capacity; fair queueing not adapted to LLMs (output length unknown). | Virtual token counter: service = w_p·input + w_q·output tokens (w_p=1, w_q=2 in eval); serve least-served client; 2x bound on service difference. KV cache only as a memory limit. | Synthetic (constant, on/off, Poisson, distribution shift) + LMSYS Chatbot Arena trace — verified | FCFS, RPM, LCF — verified | Llama-2-7b (A10G), Llama-2-13b (A100); in S-LoRA |
| **Preble**, Srivatsa et al. | arXiv 2407.00023 (v2, Oct 2024). Venue **unverified** (believed ICLR 2025). | Distributed serving is not prompt-cache-aware. | E2 global scheduler: exploit GPU with longest cached prefix or explore by load cost; rebalancing; local queue with prefix sharing and fairness. Layer over vLLM / SGLang. | Toolbench, embodied agent (ALFWorld), video QA (NExT-QA), LooGLE, programming (APPS); Azure trace for arrivals — verified | SGLang round-robin; vLLM with prefix caching — verified | Mistral 7B, Llama-3 70B; A6000 and H100 |
| **CachedAttention / AttentionStore**, Gao et al. | arXiv 2403.19708 (v3, Jun 2024). Venue **unverified** (believed USENIX ATC 2024). | Multi-turn chat recomputes history; up to 99% of prefill is repeated. | Hierarchical KV store in host memory and disk; layer-wise preload; scheduler-aware prefetch and eviction; decoupled positional encoding. | ShareGPT — verified | Recomputation; LRU/FIFO eviction and HBM-only in ablations (from summary, not verbatim) | LLaMA-13B/65B/70B, Falcon-40B, Mistral-7B; 4x A100 80 GB |
| **CacheBlend**, Yao et al. | **EuroSys 2025** — verified | RAG chunks are not prefixes, so prefix KV reuse fails. | Reuse non-prefix KV and recompute a small subset of tokens (<15%); pipeline with loading from slower storage. On vLLM. | 2WikiMQA, Musique, SAMSum, MultiNews (+ extended versions) — from summary | Full recompute, prefix caching, full KV reuse, MapReduce, MapRerank — from summary | Mistral-7B, Yi-34B, Llama-70B; A40 |
| **Mooncake**, Qin et al. | arXiv 2407.00079 (v5). Venue **unverified** (believed FAST 2025; earlier team notes cite usenix.org/conference/fast25/presentation/qin). | Long-context serving under overload (Kimi). | Disaggregated prefill/decode; KV cache pooled from cluster CPU/DRAM/SSD; Conductor cache-aware scheduler; hot-block replication; prediction-based early rejection. | ArXiv Summarization, L-Eval, simulated 16k–128k, real trace (23,608 entries) | vLLM variants (from summary) | Dummy LLaMA2-70B-shaped model; A800 80 GB nodes |
| **SGLang / RadixAttention**, Zheng et al. | arXiv 2312.07104 (v2, Jun 2024). Venue **unverified** (believed NeurIPS 2024). | LM programs waste KV across calls. | Radix tree KV cache; LRU eviction of leaves; schedule longest matched prefix first; compressed FSM decoding. | MMLU, HellaSwag, ReAct/generative agents, tree/skeleton-of-thought, LLM judge, JSON, multi-turn chat, DSPy RAG | Guidance, vLLM v0.2.5, LMQL | Llama-7B/70B, Mixtral-8x7B, LLaVA; A10G, A100 |
| **vLLM / PagedAttention**, Kwon et al. | **SOSP 2023**, DOI 10.1145/3600006.3613165 — verified | KV memory fragmentation limits batch size. | Block-based KV with block tables; block sharing across sequences and requests. | ShareGPT, Alpaca, WMT16 (from summary) | FasterTransformer, Orca (from summary) | OPT-13B/66B/175B, LLaMA-13B |
| **LMCache**, Liu et al. | arXiv 2510.09665 (v2). Venue **not stated** (preprint). | Reuse KV across queries and engines at scale. | KV layer over CPU DRAM, local/remote disk, Redis, S3; vLLM connector (also SGLang). | Multi-round document QA, LongBench TriviaQA, vLLM random benchmark, real traces (from summary) | vLLM prefix caching + CPU offload, commercial offerings, SGLang offload (from summary) | (not extracted) |
| **S3-FIFO** "FIFO queues are all you need for cache eviction", Yang et al. | **SOSP 2023**, DOI 10.1145/3600006.3613147 — verified via authors' site (s3fifo.com) and PDF metadata; ACM page not read. | LRU-family eviction is complex and keeps one-hit wonders. | Small FIFO S (~10%), main FIFO M, ghost FIFO G; objects hit again in S move to M. | 6,594 traces from 14 datasets (authors' site) | 12 algorithms (not named on site) | n/a |
| **TinyLFU**, Einziger, Friedman, Manes | arXiv 1512.00727 (2015); earlier version Euromicro PDP 2014 (stated). ACM TOS 2017 **unverified**. | Admission for skewed access. | Approximate frequency sketch; admit new item only if more frequent than eviction victim; W-TinyLFU adds a window. | (abstract: various traces) | Other replacement policies | n/a |
| **LooGLE** (dataset), Li et al. | arXiv 2311.04939 (v2, Sep 2024). Venue **unverified** (believed ACL 2024). License **not stated** on pages read. | Long-context understanding benchmark. | 776 docs (516 arXiv papers, 105 Wikipedia, 155 scripts), 6,448 questions: summarization, short-dependency QA, cloze, long-dependency QA. Avg ~21k–36k tokens per doc by source. | — | GPT-4, GPT-3.5, ChatGLM2, LongLLaMa, RWKV, LLaMA2 | — |

Notes:
- "From summary" = the fetch tool's extracted summary of a section, not verbatim text. Treat it as unverified.
- LooGLE abstract says "over 24,000 tokens per document" but the per-source table gives 20,887 / 21,017 / 36,412 average tokens. Quote the table if we cite numbers.
- DLPM's text says "three baseline scheduling algorithms" but its list has four bullets, one being D²LPM itself.
- Model card / technical report for Qwen2.5 still needs a verified citation (not done here).

## Reference list (to convert to BibTeX)

Venues for SGLang, VTC, CachedAttention, Mooncake, LooGLE and TinyLFU were confirmed on 2026-11-29 from USENIX pages or Crossref DOI records (RPT-02, `related-work-venues.md`; the report session re-checked the LooGLE, TinyLFU and SGLang DOIs on Crossref at 18:53 MST). Preble rests on the authors' BibTeX only. The "unverified" venue notes in the full table below are superseded by this list.

- [vLLM] W. Kwon et al. Efficient Memory Management for Large Language Model Serving with PagedAttention. SOSP 2023. arXiv 2309.06180.
- [SGLang] L. Zheng, L. Yin, Z. Xie, C. Sun, J. Huang, C. H. Yu, S. Cao, C. Kozyrakis, I. Stoica, J. E. Gonzalez, C. Barrett, Y. Sheng. SGLang: Efficient Execution of Structured Language Model Programs. In *NeurIPS 2024*.
- [LMCache] Y. Liu et al. LMCache: An Efficient KV Cache Layer for Enterprise-Scale LLM Inference. arXiv 2510.09665.
- [Mooncake] R. Qin, Z. Li, W. He, J. Cui, F. Ren, M. Zhang, Y. Wu, W. Zheng, X. Xu. Mooncake: Trading More Storage for Less Computation — A KVCache-centric Architecture for Serving LLM Chatbot. In *FAST 2025*, pp. 155–170.
- [CachedAttention] B. Gao, Z. He, P. Sharma, Q. Kang, D. Jevdjic, J. Deng, X. Yang, Z. Yu, P. Zuo. Cost-Efficient Large Language Model Serving for Multi-turn Conversations with CachedAttention. In *USENIX ATC 2024*, pp. 111–126.
- [CacheBlend] J. Yao et al. CacheBlend: Fast Large Language Model Serving for RAG with Cached Knowledge Fusion. EuroSys 2025. arXiv 2405.16444.
- [VTC] Y. Sheng, S. Cao, D. Li, B. Zhu, Z. Li, D. Zhuo, J. E. Gonzalez, I. Stoica. Fairness in Serving Large Language Models. In *OSDI 2024*, pp. 965–988.
- [DLPM] S. Cao et al. Locality-aware Fair Scheduling in LLM Serving. arXiv 2501.14312.
- [Preble] V. Srivatsa, Z. He, R. Abhyankar, D. Li, Y. Zhang. Preble: Efficient Distributed Prompt Scheduling for LLM Serving. In *ICLR 2025*. (Venue from the authors' own BibTeX only; confirm on OpenReview/ICLR proceedings in a browser before submission.)
- [FairCache] FairCache: Demystifying Cache-Induced Unfairness in Multi-Tenant Large Language Model Serving. IEEE TPDS 37(11):2390–2406, 2026. DOI 10.1109/TPDS.2026.3729988. Code: github.com/icloud-ecnu/FairCache. (authors and details TODO: re-check on the IEEE page by hand)
- [S3-FIFO] J. Yang et al. FIFO Queues Are All You Need for Cache Eviction. SOSP 2023. DOI 10.1145/3600006.3613147. (author list TODO)
- [TinyLFU] G. Einziger, R. Friedman, B. Manes. TinyLFU: A Highly Efficient Cache Admission Policy. *ACM Transactions on Storage* 13(4), 2017. DOI 10.1145/3149371.
- [LooGLE] J. Li, M. Wang, Z. Zheng, M. Zhang. LooGLE: Can Long-Context Language Models Understand Long Contexts? In *ACL 2024 (Long Papers)*, pp. 16304–16333.
