// OrbitLab SIL ABI v1. Integer percent inputs. No imports or hardware access.
int tick(int soc, int fill, int allow) {
    if (soc < 30) return 0;
    int capture = fill < 100 ? 1 : 0;
    int downlink = fill > 0 ? 2 : 0;
    return allow & (capture | downlink);
}
