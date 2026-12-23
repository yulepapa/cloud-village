"""Encode a row-major label field as RLE for the coloring engine."""
import base64,struct,itertools

def packed(labels):
    compressed=bytearray()
    for label,part in itertools.groupby(labels):
        n=len(list(part))
        while n:
            compressed.extend(struct.pack('<BH',label,min(65535,n)))
            n-=min(n,65535)
    return base64.b64encode(compressed).decode()
