---
layout: page
title: Caching model outputs at scale
permalink: /engineering/ml-output-caching/
---

At Apple, I designed and implemented multi-region model-output caching with cascading invalidation. My [public résumé]({{ '/Sean_Bangalore_Resume.pdf' | relative_url }}) reports that the work avoided 40% of GPU inference requests and reduced median latency by 70%, with 2 ms of impact at p99. Caching and broader serving optimization produced an estimated $10 million-plus in annual infrastructure savings.

The architecture and numbers below are an illustrative design exercise. The production figures above are reported outcomes.

## Where to cache

A response cache can skip an entire model invocation when a later request can reuse a completed output. Prefix caching reuses attention state for shared input tokens and still generates the new output. A workload with repeated deterministic requests can benefit from response caching. Long repeated prompts with different questions usually fit prefix caching better. [NVIDIA Triton response caching](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/response_cache.html) · [vLLM prefix caching](https://docs.vllm.ai/en/latest/features/automatic_prefix_caching/)

```text
Request → build versioned key → regional cache
                                  │
                         hit ─────┴───── miss
                          │                │
                     return output    run inference
                                           │
                                    cache eligible output
                                           │
                                      return output
```

Include the model and preprocessing versions, inference settings, and every input that can change the response in the key. Scope the cache by authorization boundary when requests carry tenant-specific inputs. For stochastic generation, define whether reuse is appropriate before enabling it. When an upstream change makes old values unsafe, version the affected keys and invalidate them across regions. Bound staleness with an expiration policy sized to the product’s requirements.

## Measure work avoided and tail latency

Consider 100,000 requests with a 25% eligible hit rate. If each avoided invocation would have used 20 ms of GPU service time, the simple estimate is 500 GPU-seconds avoided. That assumes uniform cost and ignores changes to batching, utilization, and the capacity needed when a cache fails. Compare measured GPU time per completed request against an uncached control before translating hits into a fleet savings estimate.

Track hit rate and cache lookup latency alongside end-to-end p50 and p99, GPU time per completed request, error rate, and sampled output agreement. Segment by model version and region so a rollout or cold cache does not hide behind a fleet-wide average. Keep the cache lookup deadline short enough that a miss can still meet its latency budget.

## Roll out and rehearse failures

1. **Measure eligibility.** Record duplicate keys and compare sampled results before serving cached outputs.
2. **Canary one region.** Compare cache-on and cache-off traffic with the same model and workload. Check output agreement and p99 before expanding.
3. **Exercise the miss path.** Rehearse a cold region, an unavailable cache, and a model version rollout. Coalesce concurrent misses for hot keys so a popular request does not fan out across the GPU fleet.
4. **Revisit capacity after steady state.** Size for miss bursts and failover before removing capacity. A regional cache can improve median latency while a slow lookup or a cold-start wave still hurts the tail.

[Back to engineering]({{ '/engineering/' | relative_url }})
