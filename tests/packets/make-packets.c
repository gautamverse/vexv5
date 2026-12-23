#include "common/cobs.h"
#include <stdio.h>
#include <string.h>
int main(){char l[400];while(fgets(l,400,stdin)){size_t n=strlen(l);unsigned char o[900];size_t m=cobs_encode_measure((unsigned char*)l,n,0x74756f73);cobs_encode(o,(unsigned char*)l,n,0x74756f73);fwrite(o,1,m,stdout);putchar(0);}}
