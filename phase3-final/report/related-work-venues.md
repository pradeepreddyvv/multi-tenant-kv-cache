# Related-work venues (RPT-02)

Checked 2026-11-29 (MST) by session "asking questions dis". Only the paper titles and arXiv IDs went into web requests.

**Sources used**
- Publisher pages: USENIX `citation_*` meta tags; Crossref DOI records for ACM, ACL and NeurIPS.
- The arXiv API.
- The authors' own repository, used for Preble only.

**Sources that didn't work**
- DBLP served a bot-check page ("Making sure you're not a bot!"), so it was not used.
- iclr.cc and proceedings.iclr.cc refused connections.
- OpenReview served a browser check.

## Results

| Key | Authors | Title (as published) | Venue | Year | URL checked | Status |
|---|---|---|---|---|---|---|
| [SGLang] | Lianmin Zheng, Liangsheng Yin, Zhiqiang Xie, Chuyue Sun, Jeff Huang, Cody Hao Yu, Shiyi Cao, Christos Kozyrakis, Ion Stoica, Joseph E. Gonzalez, Clark Barrett, Ying Sheng | SGLang: Efficient Execution of Structured Language Model Programs | Advances in Neural Information Processing Systems 37 (NeurIPS 2024), pp. 62557–62583. DOI 10.52202/079017-2000 | 2024 | https://api.crossref.org/works/10.52202/079017-2000 (Crossref record for the NeurIPS proceedings) | confirmed |
| [VTC] | Ying Sheng, Shiyi Cao, Dacheng Li, Banghua Zhu, Zhuohan Li, Danyang Zhuo, Joseph E. Gonzalez, Ion Stoica | Fairness in Serving Large Language Models | 18th USENIX Symposium on Operating Systems Design and Implementation (OSDI 24), pp. 965–988 | 2024 | https://www.usenix.org/conference/osdi24/presentation/sheng | confirmed |
| [Preble] | Vikranth Srivatsa, Zijian He, Reyna Abhyankar, Dongming Li, Yiying Zhang | Preble: Efficient Distributed Prompt Scheduling for LLM Serving | The Thirteenth International Conference on Learning Representations (ICLR 2025) | 2025 | https://github.com/WukLab/preble (README "Citation" BibTeX, fetched via api.github.com/repos/WukLab/preble/readme) | confirmed by the authors' BibTeX only; the ICLR and OpenReview pages could not be reached (see note 1) |
| [CachedAttention] | Bin Gao, Zhuomin He, Puru Sharma, Qingxuan Kang, Djordje Jevdjic, Junbo Deng, Xingkun Yang, Zhou Yu, Pengfei Zuo | Cost-Efficient Large Language Model Serving for Multi-turn Conversations with CachedAttention | 2024 USENIX Annual Technical Conference (USENIX ATC 24), pp. 111–126 | 2024 | https://www.usenix.org/conference/atc24/presentation/gao-bin-cost (arXiv 2403.19708 comment also says "Accepted to USENIX ATC 2024") | confirmed |
| [Mooncake] | Ruoyu Qin, Zheming Li, Weiran He, Jialei Cui, Feng Ren, Mingxing Zhang, Yongwei Wu, Weimin Zheng, Xinran Xu | Mooncake: Trading More Storage for Less Computation — A KVCache-centric Architecture for Serving LLM Chatbot | 23rd USENIX Conference on File and Storage Technologies (FAST 25), pp. 155–170 | 2025 | https://www.usenix.org/conference/fast25/presentation/qin | confirmed (title differs from arXiv; see note 2) |
| [LooGLE] | Jiaqi Li, Mengmeng Wang, Zilong Zheng, Muhan Zhang | LooGLE: Can Long-Context Language Models Understand Long Contexts? | Proceedings of the 62nd Annual Meeting of the ACL (ACL 2024), Volume 1: Long Papers, pp. 16304–16333. DOI 10.18653/v1/2024.acl-long.859 | 2024 | https://api.crossref.org/works/10.18653/v1/2024.acl-long.859 (Crossref record for the ACL Anthology) | confirmed |
| [TinyLFU] | Gil Einziger, Roy Friedman, Ben Manes | TinyLFU: A Highly Efficient Cache Admission Policy | ACM Transactions on Storage 13(4), pp. 1–31. DOI 10.1145/3149371 | 2017 | https://api.crossref.org/works/10.1145/3149371 (Crossref record for ACM) | confirmed (journal version) |

## Notes

1. **Preble.** The ICLR 2025 venue comes from the authors' own README BibTeX (`booktitle={The Thirteenth International Conference on Learning Representations}, year={2025}`). This session could not open a publisher or OpenReview page:
   - iclr.cc and proceedings.iclr.cc returned ECONNREFUSED;
   - OpenReview returned a browser check.

   Before the final submission, open https://openreview.net (search "Preble") in a browser, or use the ICLR 2025 proceedings, to confirm the paper is in the main conference. The arXiv record (2407.00023v2) has no journal_ref.

2. **Mooncake.** The published FAST 25 title is "Mooncake: Trading More Storage for Less Computation — A KVCache-centric Architecture for Serving LLM Chatbot". The arXiv title (2407.00079v5), which related-work.md currently uses, is "Mooncake: A KVCache-centric Disaggregated Architecture for LLM Serving". Cite the FAST title. Author list and order are taken from the USENIX page.

3. **TinyLFU.** Crossref also has the earlier conference version: Einziger and Friedman, "TinyLFU: A Highly Efficient Cache Admission Policy", Euromicro PDP 2014, pp. 146–153, DOI 10.1109/PDP.2014.34. That version has two authors; Manes was added in the 2017 journal version. Cite the TOS 2017 version unless the text relies on the 2014 one.
   - Crossref gives the TOS article's title as just "TinyLFU". Its subtitle is the same as the 2014 title.
   - Crossref gives pages 1–31 and no article number, so none is listed here.

4. **SGLang.** The Crossref author list spells "Cody Yu" and "Joseph Gonzalez". The arXiv record (2312.07104) uses "Cody Hao Yu" and "Joseph E. Gonzalez". Use the arXiv spelling.

5. None of the arXiv records (checked through export.arxiv.org/api) carry a journal_ref or DOI field. Venues therefore come from the publisher pages, Crossref records or the authors' BibTeX, not from arXiv.

## Suggested reference lines (for the report session to merge)

- [SGLang] L. Zheng, L. Yin, Z. Xie, C. Sun, J. Huang, C. H. Yu, S. Cao, C. Kozyrakis, I. Stoica, J. E. Gonzalez, C. Barrett, Y. Sheng. SGLang: Efficient Execution of Structured Language Model Programs. In *NeurIPS 2024*.
- [VTC] Y. Sheng, S. Cao, D. Li, B. Zhu, Z. Li, D. Zhuo, J. E. Gonzalez, I. Stoica. Fairness in Serving Large Language Models. In *OSDI 2024*, pp. 965–988.
- [Preble] V. Srivatsa, Z. He, R. Abhyankar, D. Li, Y. Zhang. Preble: Efficient Distributed Prompt Scheduling for LLM Serving. In *ICLR 2025*.
- [CachedAttention] B. Gao, Z. He, P. Sharma, Q. Kang, D. Jevdjic, J. Deng, X. Yang, Z. Yu, P. Zuo. Cost-Efficient Large Language Model Serving for Multi-turn Conversations with CachedAttention. In *USENIX ATC 2024*, pp. 111–126.
- [Mooncake] R. Qin, Z. Li, W. He, J. Cui, F. Ren, M. Zhang, Y. Wu, W. Zheng, X. Xu. Mooncake: Trading More Storage for Less Computation — A KVCache-centric Architecture for Serving LLM Chatbot. In *FAST 2025*, pp. 155–170.
- [LooGLE] J. Li, M. Wang, Z. Zheng, M. Zhang. LooGLE: Can Long-Context Language Models Understand Long Contexts? In *ACL 2024 (Long Papers)*, pp. 16304–16333.
- [TinyLFU] G. Einziger, R. Friedman, B. Manes. TinyLFU: A Highly Efficient Cache Admission Policy. *ACM Transactions on Storage* 13(4), 2017. DOI 10.1145/3149371.
